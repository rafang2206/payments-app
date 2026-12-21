# infra

Infraestructura en AWS definida con Terraform. Se crea por fases:

| Tarea | Recursos |
|---|---|
| I4 | Red (VPC, subredes, internet gateway), PostgreSQL en RDS y parámetros secretos en SSM |
| I5 | Repositorio de imágenes, ECS Fargate, balanceador y CloudFront para la API; migraciones y seed |
| I6 | S3 y CloudFront para el frontend, con cabeceras de seguridad |

## Arquitectura

```
Internet ──HTTPS──▶ CloudFront ──▶ ALB ──▶ ECS Fargate (API) ──TLS──▶ RDS PostgreSQL
                                             │                     (subredes privadas)
                                             └──HTTPS──▶ pasarela de pagos (sandbox)
```

- **Red:** una VPC con dos subredes públicas y dos privadas, en dos zonas de disponibilidad, como exigen RDS y el balanceador.
- **Sin NAT gateway.** Las tareas de la API corren en las subredes públicas con IP pública, para llamar a la pasarela y descargar su imagen. Su grupo de seguridad solo acepta tráfico del balanceador. Así no se paga NAT.
- **Base de datos:** PostgreSQL 17 en RDS (`db.t4g.micro`, 20 GiB gp3, cifrado), en las subredes privadas y sin acceso público.
  - Solo acepta conexiones del grupo de seguridad de la API.
  - `rds.force_ssl=1` rechaza las conexiones sin TLS.
  - La API verifica el certificado y el nombre del servidor: `sslmode=verify-full`, con la CA de RDS incluida en la imagen.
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

Para ver los valores de salida:

```bash
terraform output
```

## Estado de Terraform

El estado se guarda en local (`infra/terraform.tfstate`) y **contiene la contraseña de la base de datos**: está en `.gitignore` y no debe compartirse. Para un entorno de más de un día, conviene un backend remoto: S3 con cifrado y bloqueo.

## Costos y limpieza

El despliegue es de demostración y está pensado para durar poco.

| Recurso | Costo aproximado en us-east-1 |
|---|---|
| RDS `db.t4g.micro` | ~0,016 USD por hora |
| 20 GiB gp3 | ~2,3 USD al mes, prorrateado |
| Parámetros de SSM (estándar) | Sin costo |

Al terminar, se borra todo con:

```bash
terraform destroy
```

La base de datos se elimina sin snapshot final (`skip_final_snapshot`) y sin protección contra borrado. Activa `db_deletion_protection` si hay que conservar los datos.
