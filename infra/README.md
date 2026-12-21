# infra

Infraestructura en AWS definida con Terraform. Se crea por fases:

| Tarea | Recursos |
|---|---|
| I4 | Red (VPC, subredes, internet gateway), PostgreSQL en RDS y parámetros secretos en SSM |
| I5 | Repositorio de imágenes (ECR), ECS Fargate, balanceador y CloudFront para la API; migraciones y seed |
| I6 | S3 y CloudFront para el frontend, con cabeceras de seguridad |

## Arquitectura

```
Navegador ──HTTPS──▶ CloudFront (frontend) ──OAC──▶ S3 privado
    │
    ├──HTTPS──▶ CloudFront (API) ──▶ ALB ──▶ ECS Fargate ──TLS──▶ RDS PostgreSQL
    │                                           │                 (subredes privadas)
    │                                           └──HTTPS──▶ pasarela de pagos (sandbox)
    └──HTTPS──▶ pasarela de pagos: solo la tokenización de la tarjeta
```

- **Red:** una VPC con dos subredes públicas y dos privadas, en dos zonas de disponibilidad, como exigen RDS y el balanceador.
- **Sin NAT gateway.** Las tareas de la API corren en las subredes públicas con IP pública, para llamar a la pasarela y descargar su imagen. Su grupo de seguridad solo acepta tráfico del balanceador. Así no se paga NAT.
- **Base de datos:** PostgreSQL 17 en RDS (`db.t4g.micro`, 20 GiB gp3, cifrado), en las subredes privadas y sin acceso público.
  - Solo acepta conexiones del grupo de seguridad de la API.
  - `rds.force_ssl=1` rechaza las conexiones sin TLS.
  - La API verifica el certificado y el nombre del servidor: `sslmode=verify-full`, con la CA de RDS incluida en la imagen.
- **API:** corre en ECS Fargate con ARM64, la misma arquitectura que un Mac con Apple Silicon, así que la imagen se construye sin emulación.
  - 0,25 vCPU y 512 MiB, con una tarea.
  - Sistema de archivos de solo lectura, usuario `node` y ningún rol de tarea, porque la app no llama a AWS.
  - Si un despliegue no llega a estar sano, ECS vuelve a la versión anterior.
- **Balanceador (ALB):** solo acepta tráfico de CloudFront, con dos barreras:
  - Su grupo de seguridad admite solo la lista de direcciones `origin-facing` de CloudFront.
  - El listener responde 403 a toda petición que no traiga la cabecera secreta `X-Origin-Verify`, que añade nuestra distribución.

  Enruta a las tareas según `/ready`, así que una tarea solo recibe tráfico cuando ya llega a la base de datos.
- **CloudFront (API):** da HTTPS con el certificado de `*.cloudfront.net`, sin caché, y rechaza HTTP plano (`https-only`). Así un `POST` nunca se redirige y pierde su cuerpo. Entre CloudFront y el ALB el tráfico va por HTTP, porque un certificado para el ALB exigiría un dominio propio. Con un dominio propio, se añadiría un certificado de ACM y el origen pasaría a HTTPS.
- **Frontend:** está en un bucket S3 privado, con cifrado y Block Public Access. Solo nuestra distribución de CloudFront puede leerlo (Origin Access Control), y la política del bucket rechaza las peticiones sin TLS.
  - CloudFront redirige HTTP a HTTPS y sirve `index.html` en las rutas del cliente.
  - Añade las cabeceras de seguridad:
    - CSP estricta: sin scripts ni estilos en línea, conexiones solo a la propia app, la API y el origen de la pasarela, y `frame-ancestors 'none'`.
    - HSTS de dos años, `X-Content-Type-Options`, `X-Frame-Options: DENY` y `Referrer-Policy`.
    - `Permissions-Policy`, `Cross-Origin-Opener-Policy` y `Cross-Origin-Resource-Policy`.
  - El origen de la pasarela para la CSP se lee del parámetro `PAYMENT_API_URL` de SSM, así que no se escribe en el repositorio.
- **CORS:** la API acepta su frontend desplegado; `api_cors_origins` añade otros orígenes, como `http://localhost:5173` para probar un frontend local.
- **IP del cliente:** `TRUST_PROXY_HOPS=2` (CloudFront y ALB), para que el rate limit cuente la IP real del cliente.
- **Secretos:** van como `SecureString` en SSM Parameter Store, bajo `/payments-app/demo/`.
  - Terraform genera la contraseña de la base de datos y construye `DATABASE_URL`.
  - Los parámetros de la pasarela los crea Terraform con un valor vacío, y sus valores los cargas tú con un script. Así las llaves no pasan por Terraform ni por su estado.
  - El grupo de seguridad por defecto de la VPC queda vacío.

## Requisitos

- Terraform 1.10 o superior: `brew install hashicorp/tap/terraform`. También sirve la imagen oficial: `docker run --rm -it -v "$PWD":/w -w /w hashicorp/terraform:1.14 <comando>`, aunque los comandos que llaman a AWS necesitan además tus credenciales dentro del contenedor.
- AWS CLI v2 con una sesión en la cuenta donde se despliega (`aws login` o `aws configure sso`), con permisos para crear red, RDS, SSM, ECS, ECR, ELB, CloudFront, S3 e IAM.

## Despliegue de I4

Desde esta carpeta:

```bash
terraform init
```

```bash
terraform plan -out tfplan
```

```bash
terraform apply tfplan
```

RDS tarda entre 5 y 10 minutos en crearse. Después, carga los valores de la pasarela en SSM. El script pide cada valor sin mostrarlo en pantalla:

```bash
./scripts/set-gateway-parameters.sh
```

Usa la URL y las llaves de **sandbox**: la API rechaza al arrancar las llaves de producción. Las migraciones y el seed se ejecutan en I5, con una tarea de ECS dentro de la VPC, porque la base de datos no es accesible desde internet.

## Despliegue de I5 (API)

Necesita Docker en marcha. Desde esta carpeta:

1. Crea el repositorio de imágenes. Solo hace falta la primera vez:

   ```bash
   terraform apply -target=aws_ecr_repository.api -target=aws_ecr_lifecycle_policy.api
   ```

   Terraform avisa de que `-target` es para casos puntuales; es lo esperado.

2. Construye la imagen y publícala en ECR. El script la etiqueta con el commit actual (o con `-dirty-<fecha>` si hay cambios sin commit en el backend) y deja la etiqueta en `api-image.auto.tfvars`:

   ```bash
   ./scripts/push-api-image.sh
   ```

3. Crea el resto: ECS, el balanceador y CloudFront. CloudFront tarda unos minutos.

   ```bash
   terraform apply
   ```

4. Aplica las migraciones y carga los productos. Cada comando espera a que la tarea termine y muestra sus logs:

   ```bash
   ./scripts/run-api-task.sh migrate
   ```

   ```bash
   ./scripts/run-api-task.sh seed
   ```

5. Comprueba la API:

   ```bash
   curl "$(terraform output -raw api_url)/ready"
   ```

   Swagger queda en `terraform output -raw api_docs_url`.

6. Opcional: en el panel de sandbox de la pasarela, configura como URL de eventos la que devuelve `terraform output -raw api_webhook_url`. Sin ella, los pagos se resuelven igual consultando su estado.

Para publicar una versión nueva del backend, repite los pasos 2 y 3, y el 4 si hay migraciones nuevas. Para detener la API sin borrar nada, aplica con `-var api_desired_count=0`.

Los logs están en CloudWatch, en el grupo `/ecs/payments-app/api`, y se guardan 7 días:

```bash
aws logs tail /ecs/payments-app/api --follow
```

Para ver los valores de salida:

```bash
terraform output
```

## Despliegue de I6 (frontend)

Desde esta carpeta:

1. Crea el bucket y la distribución, y actualiza el CORS de la API, que se despliega de nuevo:

   ```bash
   terraform apply
   ```

2. Construye el frontend contra la API desplegada y súbelo. El script lee la URL de sandbox y la llave pública de la pasarela de los mismos parámetros de SSM que usa la API; los dos son públicos y acaban en el bundle.
   - Los archivos con hash (`assets/`) se cachean un año.
   - El resto (`index.html`, el favicon y las imágenes) se revalida en cada visita, y se invalida en CloudFront.

   ```bash
   ./scripts/deploy-frontend.sh
   ```

3. Abre la app:

   ```bash
   open "$(terraform output -raw frontend_url)"
   ```

Para publicar una versión nueva del frontend basta con repetir el paso 2.

## Estado de Terraform

El estado se guarda en local (`infra/terraform.tfstate`) y **contiene la contraseña de la base de datos**: está en `.gitignore` y no debe compartirse. Para un entorno de más de un día, conviene un backend remoto: S3 con cifrado y bloqueo.

## Costos y limpieza

El despliegue es de demostración y está pensado para durar poco.

| Recurso | Costo aproximado en us-east-1 |
|---|---|
| RDS `db.t4g.micro` | ~0,016 USD por hora |
| 20 GiB gp3 | ~2,3 USD al mes, prorrateado |
| Parámetros de SSM (estándar) | Sin costo |
| Fargate ARM64, 0,25 vCPU y 0,5 GiB | ~0,01 USD por hora |
| ALB | ~0,023 USD por hora, más el uso |
| IPv4 públicas (ALB y tarea) | ~0,005 USD por hora cada una |
| CloudFront, S3, ECR y CloudWatch | Céntimos con este tráfico |

Con todo en marcha son unos 0,07 USD por hora, cerca de 1,7 USD al día.

Al terminar, se borra todo con:

```bash
terraform destroy
```

La base de datos se elimina sin snapshot final (`skip_final_snapshot`) y sin protección contra borrado. Activa `db_deletion_protection` si hay que conservar los datos.
