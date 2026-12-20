// Validates the environment first: fails fast if it is incomplete.
import './shared/config'
import ReactDOM from 'react-dom/client'
import { Provider } from 'react-redux'
import { RouterProvider } from '@tanstack/react-router'
import { getRouter } from './router'
import { setupStore } from './app/store'

const store = setupStore()
const router = getRouter()

const rootElement = document.getElementById('app')!

if (!rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement)
  root.render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  )
}
