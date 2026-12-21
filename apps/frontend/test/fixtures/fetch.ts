/** A fake `fetch` answer: `{ status, body }`, or `{ reject: true }`. */
export type FakeAnswer =
  | { status?: number; body: unknown }
  | { status?: number; invalidJson: true }
  | { reject: true }

/**
 * Replaces the global `fetch` (jsdom has none) with a mock that gives the
 * answers in order, repeating the last one. Returns the mock.
 */
export function mockFetch(...answers: Array<FakeAnswer>) {
  let call = 0
  const mock = jest.fn(async () => {
    const answer = answers[Math.min(call++, answers.length - 1)]
    if ('reject' in answer) {
      throw new TypeError('Failed to fetch')
    }
    const status = answer.status ?? 200
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => {
        if ('invalidJson' in answer) throw new SyntaxError('Unexpected token')
        return answer.body
      },
    }
  })
  globalThis.fetch = mock as unknown as typeof fetch
  return mock
}
