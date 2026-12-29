import { ButtonLink } from '../components/Button'
import { Screen } from '../components/Screen'

export function NotFound() {
  return (
    <Screen id="not-found" title="Page not found" trail={[{ label: 'Shop', to: '/' }]}>
      <p className="mb-6">The address may be mistyped, or the page may have moved.</p>
      <ButtonLink to="/">Back to shop</ButtonLink>
    </Screen>
  )
}
