import { cn } from './cn'

describe('cn', () => {
  it('joins the truthy class names', () => {
    expect(cn('a', false, null, undefined, '', 'b')).toBe('a b')
  })
})
