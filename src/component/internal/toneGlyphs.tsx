import React from 'react'

/**
 * The signs of the tones (UI Kit IcStatusInfo, IcActionApprove, IcStatusWarning, IcStatusBlock) and the bin of a
 * removal (IcActionTrash): 24-unit strokes for an `svg` that draws them with `stroke="currentColor"`.
 */
export const PNE_TONE_GLYPH = {
    info: (
        <>
            <circle cx={12} cy={12} r={9} />
            <path d='M11 11h1v6M12 7.6v.2' />
        </>
    ),
    success: <path d='M5 14l3.5 3.5L19 6.5' />,
    warning: <path d='M12 4.5 3.5 19h17L12 4.5ZM12 10v4.5M12 17v.2' />,
    error: (
        <>
            <circle cx={12} cy={12} r={9} />
            <path d='M6 6l12 12' />
        </>
    ),
    trash: (
        <path d='M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 11.6a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4L17.5 7M10 11v5.5M14 11v5.5' />
    ),
} as const

export type PneToneGlyphName = keyof typeof PNE_TONE_GLYPH

/** A sign of `PNE_TONE_GLYPH` in the stroke of the current colour. */
export const PneToneGlyph = ({name, ...props}: {name: PneToneGlyphName} & React.SVGProps<SVGSVGElement>) => (
    <svg
        aria-hidden='true'
        fill='none'
        stroke='currentColor'
        strokeLinecap='round'
        strokeLinejoin='round'
        strokeWidth={1.5}
        viewBox='0 0 24 24'
        {...props}
    >
        {PNE_TONE_GLYPH[name]}
    </svg>
)
