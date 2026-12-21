/**
 * Compact JWE encryption with the browser's WebCrypto (no library): the
 * card data is encrypted with the gateway's public key before it leaves the
 * page. Algorithms, as the gateway requires: `RSA-OAEP-256` to wrap the
 * content key and `A256GCM` to encrypt the content.
 */

const encoder = new TextEncoder()

/** RFC 7515 base64url, without padding. */
export function base64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64)
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

/** DER length: short form under 128, long form above. */
function derLength(length: number): Array<number> {
  if (length < 0x80) return [length]
  const bytes: Array<number> = []
  for (let n = length; n > 0; n >>= 8) bytes.unshift(n & 0xff)
  return [0x80 | bytes.length, ...bytes]
}

const der = (tag: number, content: Uint8Array) =>
  Uint8Array.from([tag, ...derLength(content.length), ...content])

// AlgorithmIdentifier { rsaEncryption (1.2.840.113549.1.1.1), NULL }
const RSA_ALGORITHM = Uint8Array.from([
  0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01,
  0x05, 0x00,
])

/**
 * The DER bytes of a PEM public key, as SubjectPublicKeyInfo (`BEGIN PUBLIC
 * KEY`). A PKCS#1 key (`BEGIN RSA PUBLIC KEY`) is wrapped into one, since
 * WebCrypto only imports SPKI.
 */
export function pemToSpki(pem: string): Uint8Array<ArrayBuffer> {
  const match =
    /-----BEGIN (RSA )?PUBLIC KEY-----([\s\S]+?)-----END \1?PUBLIC KEY-----/.exec(
      pem,
    )
  if (!match) throw new Error('Not a PEM public key')
  const body = base64ToBytes(match[2].replace(/\s+/g, ''))
  if (!match[1]) return body
  const bitString = der(0x03, Uint8Array.from([0x00, ...body]))
  return der(0x30, Uint8Array.from([...RSA_ALGORITHM, ...bitString]))
}

/** Encrypts `plaintext` for the holder of `publicKeyPem`, as compact JWE. */
export async function encryptJwe(
  plaintext: string,
  publicKeyPem: string,
): Promise<string> {
  const { subtle } = globalThis.crypto
  const publicKey = await subtle.importKey(
    'spki',
    pemToSpki(publicKeyPem),
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt'],
  )

  const header = base64Url(
    encoder.encode(JSON.stringify({ alg: 'RSA-OAEP-256', enc: 'A256GCM' })),
  )
  // A fresh content key and IV for every card.
  const contentKey = globalThis.crypto.getRandomValues(new Uint8Array(32))
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12))

  const wrappedKey = new Uint8Array(
    await subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, contentKey),
  )
  const aesKey = await subtle.importKey('raw', contentKey, 'AES-GCM', false, [
    'encrypt',
  ])
  // AES-GCM returns the ciphertext followed by the 16-byte tag; the header
  // is authenticated as additional data.
  const sealed = new Uint8Array(
    await subtle.encrypt(
      {
        name: 'AES-GCM',
        iv,
        additionalData: encoder.encode(header),
        tagLength: 128,
      },
      aesKey,
      encoder.encode(plaintext),
    ),
  )
  const ciphertext = sealed.slice(0, -16)
  const tag = sealed.slice(-16)

  return [header, wrappedKey, iv, ciphertext, tag]
    .map((part) => (typeof part === 'string' ? part : base64Url(part)))
    .join('.')
}
