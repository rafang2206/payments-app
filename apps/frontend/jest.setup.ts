import '@testing-library/jest-dom'
import { testEnv } from './test/fixtures/env'

// Fake, public-only values for the variables Vite would inject at build time.
Object.assign(process.env, testEnv)
