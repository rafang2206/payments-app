import { createPublicKey } from 'node:crypto'
import { decryptJwe, rsaKeyPair } from '../../../test/fixtures/gateway'
import { base64Url, encryptJwe, pemToSpki } from './jwe'

describe('base64Url', () => {
  it('encodes without padding and with the URL-safe alphabet', () => {
    expect(base64Url(new Uint8Array([0xfb, 0xff, 0xfe]))).toBe('-__-')
    expect(base64Url(new Uint8Array([0x61]))).toBe('YQ')
  })
})

describe('pemToSpki', () => {
  it('reads an SPKI public key', async () => {
    const { pem, spki } = await rsaKeyPair()

    expect(pemToSpki(pem)).toEqual(spki)
  })

  it('wraps a PKCS#1 public key into SPKI', async () => {
    const { pem, spki } = await rsaKeyPair()
    const pkcs1 = createPublicKey(pem).export({ type: 'pkcs1', format: 'pem' })

    expect(pkcs1).toContain('BEGIN RSA PUBLIC KEY')
    expect(pemToSpki(pkcs1 as string)).toEqual(spki)
  })

  it('rejects something that is not a PEM public key', () => {
    expect(() => pemToSpki('hello')).toThrow('Not a PEM public key')
  })
})

describe('encryptJwe', () => {
  it('produces a compact JWE that only the private key opens', async () => {
    const { pem, privateKey } = await rsaKeyPair()
    const card = JSON.stringify({ number: '4242424242424242', cvc: '123' })

    const jwe = await encryptJwe(card, pem)

    expect(jwe.split('.')).toHaveLength(5)
    expect(jwe).not.toContain('4242')
    await expect(decryptJwe(jwe, privateKey)).resolves.toEqual({
      header: { alg: 'RSA-OAEP-256', enc: 'A256GCM' },
      plaintext: card,
    })
  })

  it('uses a fresh key and IV every time', async () => {
    const { pem } = await rsaKeyPair()

    const [first, second] = await Promise.all([
      encryptJwe('same', pem),
      encryptJwe('same', pem),
    ])

    expect(first).not.toBe(second)
  })
})
