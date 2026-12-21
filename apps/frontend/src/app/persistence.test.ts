import { aCustomer, aDelivery, aTransaction } from '../../test/fixtures/state'
import { initialCheckoutState } from '../features/checkout/checkoutSlice'
import {
  STORAGE_KEY,
  STORAGE_VERSION,
  getBrowserStorage,
  loadPersistedState,
  savePersistedState,
} from './persistence'
import type { PersistedState } from './persistence'

/** In-memory Storage, so each test starts clean and can inspect writes. */
class MemoryStorage implements Storage {
  private data = new Map<string, string>()
  get length() {
    return this.data.size
  }
  clear() {
    this.data.clear()
  }
  getItem(key: string) {
    return this.data.get(key) ?? null
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null
  }
  removeItem(key: string) {
    this.data.delete(key)
  }
  setItem(key: string, value: string) {
    this.data.set(key, value)
  }
}

const savedState: PersistedState = {
  checkout: {
    step: 'summary',
    productId: 'prod-1',
    quantity: 2,
    customer: aCustomer(),
    delivery: aDelivery(),
  },
  transaction: { current: aTransaction() },
}

const store = (value: unknown, storage = new MemoryStorage()) => {
  storage.setItem(STORAGE_KEY, JSON.stringify(value))
  return storage
}

describe('persistence', () => {
  describe('savePersistedState', () => {
    it('saves the whitelisted slices with the schema version', () => {
      const storage = new MemoryStorage()

      savePersistedState(savedState, storage)

      expect(JSON.parse(storage.getItem(STORAGE_KEY)!)).toEqual({
        version: STORAGE_VERSION,
        state: savedState,
      })
    })

    it('never saves anything outside the whitelist, such as the card', () => {
      const storage = new MemoryStorage()
      const withCard = {
        ...savedState,
        card: { token: 'tok_test_secret', lastFour: '4242' },
      }

      savePersistedState(withCard, storage)

      const raw = storage.getItem(STORAGE_KEY)!
      expect(raw).not.toContain('tok_test_secret')
      expect(Object.keys(JSON.parse(raw).state)).toEqual([
        'checkout',
        'transaction',
      ])
    })

    it('ignores storage errors such as a full quota', () => {
      const storage = new MemoryStorage()
      jest.spyOn(storage, 'setItem').mockImplementation(() => {
        throw new Error('QuotaExceededError')
      })

      expect(() => savePersistedState(savedState, storage)).not.toThrow()
    })

    it('does nothing without storage', () => {
      window.localStorage.clear()

      expect(() => savePersistedState(savedState, null)).not.toThrow()
      expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull()
    })
  })

  describe('loadPersistedState', () => {
    it('restores what was saved', () => {
      const storage = new MemoryStorage()
      savePersistedState(savedState, storage)

      expect(loadPersistedState(storage)).toEqual(savedState)
    })

    it('restores a state without customer, delivery or transaction', () => {
      const empty = {
        checkout: initialCheckoutState,
        transaction: { current: null },
      }
      const storage = store({ version: STORAGE_VERSION, state: empty })

      expect(loadPersistedState(storage)).toEqual(empty)
    })

    it('returns undefined when nothing was saved', () => {
      expect(loadPersistedState(new MemoryStorage())).toBeUndefined()
    })

    it('returns undefined without storage', () => {
      expect(loadPersistedState(null)).toBeUndefined()
    })

    it('returns undefined for corrupt JSON', () => {
      const storage = new MemoryStorage()
      storage.setItem(STORAGE_KEY, '{not json')

      expect(loadPersistedState(storage)).toBeUndefined()
    })

    it('returns undefined if reading the storage fails', () => {
      const storage = new MemoryStorage()
      jest.spyOn(storage, 'getItem').mockImplementation(() => {
        throw new Error('SecurityError')
      })

      expect(loadPersistedState(storage)).toBeUndefined()
    })

    const invalidEnvelopes: Array<[string, unknown]> = [
      ['an older version', { version: STORAGE_VERSION - 1, state: savedState }],
      ['a non-object', 'hello'],
      ['a missing state', { version: STORAGE_VERSION }],
      [
        'an unknown step',
        {
          version: STORAGE_VERSION,
          state: {
            ...savedState,
            checkout: { ...savedState.checkout, step: 'hacked' },
          },
        },
      ],
      [
        'a non-positive quantity',
        {
          version: STORAGE_VERSION,
          state: {
            ...savedState,
            checkout: { ...savedState.checkout, quantity: 0 },
          },
        },
      ],
      [
        'an incomplete customer',
        {
          version: STORAGE_VERSION,
          state: {
            ...savedState,
            checkout: { ...savedState.checkout, customer: { fullName: 'A' } },
          },
        },
      ],
      [
        'an incomplete delivery',
        {
          version: STORAGE_VERSION,
          state: {
            ...savedState,
            checkout: { ...savedState.checkout, delivery: { city: 'X' } },
          },
        },
      ],
      [
        'a transaction without paymentSent (version 1)',
        {
          version: STORAGE_VERSION,
          state: {
            ...savedState,
            transaction: {
              current: { ...aTransaction(), paymentSent: undefined },
            },
          },
        },
      ],
      [
        'a transaction without purchaseKey (version 2)',
        {
          version: STORAGE_VERSION,
          state: {
            ...savedState,
            transaction: {
              current: { ...aTransaction(), purchaseKey: undefined },
            },
          },
        },
      ],
      [
        'a status message that is not text',
        {
          version: STORAGE_VERSION,
          state: {
            ...savedState,
            transaction: {
              current: { ...aTransaction(), statusMessage: 42 },
            },
          },
        },
      ],
      [
        'an unknown transaction status',
        {
          version: STORAGE_VERSION,
          state: {
            ...savedState,
            transaction: {
              current: { ...aTransaction(), status: 'PAID' },
            },
          },
        },
      ],
      [
        'non-integer amounts',
        {
          version: STORAGE_VERSION,
          state: {
            ...savedState,
            transaction: {
              current: {
                ...aTransaction(),
                amounts: { ...aTransaction().amounts, totalInCents: '100' },
              },
            },
          },
        },
      ],
      [
        'a transaction without amounts',
        {
          version: STORAGE_VERSION,
          state: {
            ...savedState,
            transaction: { current: { ...aTransaction(), amounts: null } },
          },
        },
      ],
      [
        'a transaction without id',
        {
          version: STORAGE_VERSION,
          state: {
            ...savedState,
            transaction: { current: { ...aTransaction(), id: 1 } },
          },
        },
      ],
      [
        'a non-object transaction state',
        {
          version: STORAGE_VERSION,
          state: { ...savedState, transaction: 'x' },
        },
      ],
    ]

    it.each(invalidEnvelopes)(
      'discards and removes %s',
      (_description, envelope) => {
        const storage = store(envelope)

        expect(loadPersistedState(storage)).toBeUndefined()
        expect(storage.getItem(STORAGE_KEY)).toBeNull()
      },
    )
  })

  describe('getBrowserStorage', () => {
    afterEach(() => jest.restoreAllMocks())

    it('returns localStorage', () => {
      expect(getBrowserStorage()).toBe(window.localStorage)
    })

    it('returns undefined when localStorage is blocked', () => {
      jest.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
        throw new Error('SecurityError')
      })

      expect(getBrowserStorage()).toBeNull()
    })
  })
})
