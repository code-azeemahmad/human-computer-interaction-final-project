import tokens from '../../../design/tokens.json'
import type { Medicine } from '../lib/types'

const COLORS: Record<string, string> = tokens.carton
const { ink, line, surface } = tokens.color
const NAME_FITS = 11

type Face = { x: number; y: number; width: number }

/** The printed face shared by every pack: a colour band, the name and a large strength. */
function Print({ medicine, face, color }: { medicine: Medicine; face: Face; color: string }) {
  const [amount = '', ...unit] = medicine.strength.split(' ')
  const name =
    medicine.name.length > NAME_FITS + 5 ? `${medicine.name.slice(0, NAME_FITS)}…` : medicine.name
  const left = face.x + 8
  return (
    <g fontFamily="inherit" fill={ink.value}>
      <text x={left} y={face.y + 17} fontSize="11" fontWeight="600">
        {name}
      </text>
      <text x={left} y={face.y + 45} fontSize="27" fontWeight="800" fill={color}>
        {amount}
      </text>
      <text x={left} y={face.y + 58} fontSize="9.5">
        {unit.join(' ') || medicine.form}
      </text>
    </g>
  )
}

function Box({ medicine, color }: { medicine: Medicine; color: string }) {
  return (
    <>
      <path d="M118 28l14-9v82l-14 9z" fill={color} opacity=".75" />
      <path d="M12 28l14-9h106l-14 9z" fill={color} opacity=".45" />
      <rect x="12" y="28" width="106" height="82" fill={surface.value} stroke={line.value} />
      <rect x="12" y="96" width="106" height="14" fill={color} />
      <Print medicine={medicine} face={{ x: 12, y: 30, width: 106 }} color={color} />
    </>
  )
}

function Bottle({ medicine, color }: { medicine: Medicine; color: string }) {
  return (
    <>
      <rect x="55" y="4" width="34" height="14" rx="2" fill={color} />
      <path d="M58 18h28v7c10 3 16 8 16 16v69H42V41c0-8 6-13 16-16z" fill={color} opacity=".28" />
      <rect x="34" y="42" width="76" height="60" fill={surface.value} stroke={line.value} />
      <Print medicine={medicine} face={{ x: 34, y: 40, width: 76 }} color={color} />
    </>
  )
}

function Tube({ medicine, color }: { medicine: Medicine; color: string }) {
  return (
    <>
      <path d="M22 26h98l-8 68H30z" fill={surface.value} stroke={line.value} />
      <path d="M22 18h98v9H22z" fill={color} opacity=".5" />
      <path d="M50 94h42v16H50z" fill={color} />
      <Print medicine={medicine} face={{ x: 24, y: 28, width: 90 }} color={color} />
    </>
  )
}

const SHAPES: Record<string, typeof Box> = {
  Syrup: Bottle,
  Spray: Bottle,
  Cream: Tube,
  Gel: Tube,
}

/** Decorative: the same facts are always written as text beside it. */
export function Carton({ medicine, className }: { medicine: Medicine; className?: string }) {
  const Shape = SHAPES[medicine.form] ?? Box
  return (
    <svg viewBox="0 0 144 110" className={className} aria-hidden="true">
      <Shape medicine={medicine} color={COLORS[medicine.category] ?? tokens.color.gentian.value} />
    </svg>
  )
}
