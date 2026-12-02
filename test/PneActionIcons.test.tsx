import {Button, ThemeProvider} from '@mui/material'
import {render} from '@testing-library/react'
import * as React from 'react'

import {
    createPneTheme,
    PneAddIcon,
    PneBackIcon,
    PneDeleteIcon,
    PneEditIcon,
    PneExportIcon,
    PneImportIcon,
    PneLinkOutIcon,
    PnePasteIcon,
    PneSearchIcon,
    type Skin,
} from '../src'

const theme = createPneTheme({experimentalColor: '#026fd7'} as Skin)
const ICONS = {
    PneAddIcon,
    PneBackIcon,
    PneDeleteIcon,
    PneEditIcon,
    PneExportIcon,
    PneImportIcon,
    PneLinkOutIcon,
    PnePasteIcon,
    PneSearchIcon,
}

describe('the action icons of UI Kit', () => {
    it.each(Object.entries(ICONS))(
        '%s is the UI Kit glyph on its 24 grid, painted by the text colour',
        (_name, Icon) => {
            const {container} = render(<Icon />)
            const svg = container.querySelector('svg') as SVGSVGElement
            expect(svg.getAttribute('viewBox')).toBe('0 0 24 24')
            const paths = [...svg.querySelectorAll('path')]
            expect(paths.length).toBeGreaterThan(0)
            expect(paths.every(path => path.getAttribute('fill') === 'currentColor')).toBe(true)
        },
    )

    it.each([
        ['small', '16px'],
        ['medium', '18px'],
        ['large', '24px'],
    ] as const)('takes the icon size of a %s button: %s', (size, px) => {
        const {container} = render(
            <ThemeProvider theme={theme}>
                <Button size={size} variant='contained' startIcon={<PneAddIcon />} endIcon={<PneLinkOutIcon />}>
                    Add gate
                </Button>
            </ThemeProvider>,
        )
        // The slot gives an SvgIcon its size through --pne-icon-size; a bare svg gets the width and height.
        for (const slot of container.querySelectorAll('.MuiButton-startIcon, .MuiButton-endIcon')) {
            expect(window.getComputedStyle(slot).getPropertyValue('--pne-icon-size').trim()).toBe(px)
            expect(slot.querySelector('svg')?.classList.contains('MuiSvgIcon-root')).toBe(true)
        }
    })
})
