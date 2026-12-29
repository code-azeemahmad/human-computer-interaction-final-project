// Decides which frame each click opens in the clickable Figma screens.
// Follows design/navigation.json, with the state that fits the story.

const OUT_OF_STOCK = 'fexofenadine'
const isGuest = (frame) =>
  /^S1-(shop|empty|loading|error)|^S3-empty|^S6|^page-not-found/.test(frame)
const hasCart = (frame) => /^S1-added|^S2-added|^S3-(cart|problem)|^S4-(?!order-again)/.test(frame)

function followLink(href, frame) {
  const home = isGuest(frame) ? 'S1-shop' : frame.startsWith('S7') ? 'S1-shop' : 'S1-signed-in'
  if (href === '/') return home
  if (href.startsWith('/?category')) return 'S1-category'
  if (href.startsWith('/medicines/'))
    return href.includes(OUT_OF_STOCK) ? 'S2-out-of-stock' : 'S2-details'
  if (href === '/cart') return hasCart(frame) ? 'S3-cart' : 'S3-empty'
  if (href.startsWith('/checkout')) return 'S4-order-again'
  if (href === '/orders') return isGuest(frame) ? 'S6-sign-in' : 'S5-orders'
  if (href === '/sign-in') return 'S6-sign-in'
  if (href === '/review') return 'S7-review'
  return null
}

// [frame pattern, button name pattern, frame that opens]. The first match wins.
const BUTTONS = [
  [/^S1-sign-out/, /^Stay/, 'S1-signed-in'],
  [/^S7-sign-out/, /^Stay/, 'S7-review'],
  [/sign-out-dialog/, /^Sign out/, 'S1-shop'],
  [/^S7/, /^Sign out/, 'S7-sign-out-dialog'],
  [/./, /^Sign out/, 'S1-sign-out-dialog'],
  [/^S1/, /^(Search|Add to cart: Paracetamol 120)/, 'S1-search'],
  [/^S1-(search|added)/, /^Clear search/, 'S1-signed-in'],
  [/^S1/, /^Add to cart/, 'S1-added'],
  [/^S1/, /^Antibiotics/, 'S1-category'],
  [/^S1/, /^(All medicines|Show all medicines|Try again)/, 'S1-signed-in'],
  [/^S1-phone$/, /^Menu/, 'S1-phone-menu'],
  [/^S1-phone-menu/, /^Menu/, 'S1-phone'],
  [/^S2/, /^Add to cart/, 'S2-added'],
  [/^S2/, /^Remove from cart/, 'S2-details'],
  [/^S3-problem/, /^Remove Fexofenadine/, 'S3-cart'],
  [/^S3/, /^Go to checkout/, 'S4-checkout'],
  [/^S4-checkout|^S4-missing/, /Choose prescription file/, 'S4-wrong-file'],
  [/^S4-(wrong|change)/, /Choose prescription file/, 'S4-ready'],
  [/^S4/, /^Change details/, 'S4-change-details'],
  [/^S4-order-again/, /^Place order/, 'S5-placed'],
  [/^S4-ready/, /^Place order/, 'S5-sent-to-pharmacist'],
  [/^S4/, /^Place order/, 'S4-missing-file'],
  [/^S5-cancel-dialog/, /^Keep order/, 'S5-placed'],
  [/^S5-cancel-dialog/, /^Cancel order/, 'S5-cancelled'],
  [/^S5/, /^Cancel order/, 'S5-cancel-dialog'],
  [/^S5-details/, /^Details of order GP-1002/, 'S5-orders'],
  [/^S5/, /^Details of order GP-1002/, 'S5-details'],
  [/^S6-(sign-in|error)/, /^Create account/, 'S6-create-account'],
  [/^S6-create-account/, /^Sign in/, 'S6-sign-in'],
  [/^S6/, /^(Sign in|Create account)/, 'S1-signed-in'],
  [/^S7-reject-dialog/, /^Go back/, 'S7-review'],
  [/^S7-reject-dialog/, /^Do not approve/, 'S7-refused'],
  [/^S7/, /^Approve order/, 'S7-approved'],
  [/^S7/, /^Do not approve/, 'S7-reject-dialog'],
  [/^S7/, /^To check/, 'S7-review'],
  [/^S7/, /^To send/, 'S7-to-send-empty'],
  [/^S7/, /^On the way/, 'S7-on-the-way'],
  [/^S7-(review|second)/, /^GP-1005/, 'S7-second-order'],
  [/^S7-second/, /^GP-1004/, 'S7-review'],
]

/** Returns the frame to open, or null when the click changes nothing worth a frame. */
export function targetOf({ name, href }, frame) {
  if (href) return followLink(href, frame)
  const rule = BUTTONS.find(([frames, names]) => frames.test(frame) && names.test(name))
  return rule?.[2] ?? null
}
