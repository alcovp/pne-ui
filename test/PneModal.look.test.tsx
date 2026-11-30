import {Button} from '@mui/material'
import * as React from 'react'
import {cleanup, render, screen} from '@testing-library/react'

import {PneModal, PneModalActions, PneThemeProvider, type Skin} from '../src'

const UI_KIT_SKIN = {experimentalColor: '#026fd7'} as Skin

const renderModal = (
    props: Partial<React.ComponentProps<typeof PneModal>> = {},
    body: React.ReactNode = 'Body text',
) => {
    render(
        <PneThemeProvider skin={UI_KIT_SKIN}>
            <PneModal
                actions={
                    <PneModalActions
                        primary={
                            <Button variant='contained' size='medium'>
                                Save
                            </Button>
                        }
                    />
                }
                onClose={() => undefined}
                open
                subtitle='3 gates selected'
                title='Min/max amounts'
                {...(props as object)}
            >
                {body}
            </PneModal>
        </PneThemeProvider>,
    )
    const dialog = screen.getByRole('dialog')
    return {
        dialog,
        header: dialog.querySelector<HTMLElement>('[data-pne-modal-header]')!,
        body: dialog.querySelector<HTMLElement>('[data-pne-modal-body]'),
        footer: dialog.querySelector<HTMLElement>('[data-pne-modal-footer]'),
    }
}

const style = (element: Element) => window.getComputedStyle(element)

describe('PneModal (UI Kit look)', () => {
    it('draws the window as a 16px-rounded card with 16px around its content, a border and a soft shadow', () => {
        const {dialog} = renderModal()

        expect(style(dialog).borderRadius).toBe('16px')
        expect(style(dialog).padding).toBe('16px')
        expect(style(dialog).border).toBe('1px solid rgb(226, 233, 240)')
        expect(style(dialog).boxShadow).toBe('0 8px 24px rgba(13, 26, 51, 0.12)')
        expect(style(dialog).background).toBe('rgb(255, 255, 255)')
        // The window takes the focus on opening and shows no ring around itself.
        expect(style(dialog).outline).toMatch(/none/)
    })

    it('sets the title 18/26 SemiBold and the subtitle 12/16 in the colours of the UI Kit', () => {
        renderModal()
        const title = screen.getByRole('heading', {name: 'Min/max amounts'})
        const subtitle = screen.getByText('3 gates selected')

        expect(style(title).fontSize).toBe('18px')
        expect(style(title).lineHeight).toBe('26px')
        expect(style(title).fontWeight).toBe('600')
        expect(style(title).color).toBe('rgb(44, 49, 54)')
        expect(style(subtitle).fontSize).toBe('12px')
        expect(style(subtitle).lineHeight).toBe('16px')
        expect(style(subtitle).color).toBe('rgb(86, 91, 97)')
        // The title stands on the middle line of the close button.
        expect(style(title.parentElement!).paddingTop).toBe('3px')
    })

    it('keeps a consumer colour of the title', () => {
        // A palette name: MUI 9 Typography ignores a dotted path like 'error.main'.
        renderModal({slotProps: {title: {color: 'error'}}})

        expect(style(screen.getByRole('heading', {name: 'Min/max amounts'})).color).toBe('rgb(211, 47, 47)')
    })

    it('draws the close cross as a 32px icon action: no fill, only the icon takes colour', () => {
        renderModal()
        const close = screen.getByRole('button', {name: 'Close'})

        expect(style(close).width).toBe('32px')
        expect(style(close).height).toBe('32px')
        expect(style(close).borderRadius).toBe('4px')
        expect(style(close).backgroundColor).toBe('rgba(0, 0, 0, 0)')
        // UI Kit Icon action: the tertiary text colour at rest.
        expect(style(close).color).toBe('rgb(110, 116, 122)')
        expect(close.querySelector('[data-testid="PneCloseIcon"]')).not.toBeNull()
    })

    it('parts the header and the buttons from the body by hairlines inside the padding of the window', () => {
        const {header, body, footer} = renderModal()

        expect(style(header).padding).toBe('0px 0px 8px 0px')
        expect(style(header).borderBottom).toBe('1px solid rgb(226, 233, 240)')
        expect(style(header).alignItems).toBe('flex-start')
        expect(style(body!).padding).toBe('7px 16px 8px')
        // The body scrolls across the whole width of the window.
        expect(style(body!).margin).toBe('0px -16px')
        expect(style(body!).fontSize).toBe('14px')
        expect(style(body!).lineHeight).toBe('20px')
        expect(style(footer!).padding).toBe('7px 0px 0px')
        expect(style(footer!).borderTop).toBe('1px solid rgb(226, 233, 240)')
    })

    it('draws no hairlines in a window with no body: they would lie one on the other', () => {
        const withBody = renderModal()
        expect(withBody.dialog.hasAttribute('data-pne-modal-lines')).toBe(false)
        cleanup()

        const {dialog, header, body, footer} = renderModal({}, null)
        expect(body).toBeNull()
        expect(dialog.getAttribute('data-pne-modal-lines')).toBe('none')
        // The lines keep their pixel and lose their colour, so the window does not change its height.
        expect(style(header).borderBottomColor).toBe('rgba(0, 0, 0, 0)')
        expect(style(footer!).borderTopColor).toBe('rgba(0, 0, 0, 0)')
    })

    it('draws an action window: the cross alone, the sign of the tone, the title and the text centred, no lines', () => {
        const {dialog, header, body, footer} = renderModal(
            {subtitle: undefined, title: 'Reset the key', tone: 'danger', variant: 'action'},
            'The partner will need a new key.',
        )
        const sign = body!.querySelector<HTMLElement>('[data-pne-modal-sign]')!
        const title = screen.getByRole('heading', {name: 'Reset the key'})

        expect(dialog.getAttribute('data-pne-modal-variant')).toBe('action')
        expect(dialog.getAttribute('data-pne-modal-lines')).toBe('none')
        // The title stands in the body and still names the window.
        expect(screen.getByRole('dialog', {name: 'Reset the key'})).toBe(dialog)
        expect(header.contains(title)).toBe(false)
        expect(body!.contains(title)).toBe(true)
        expect(header.querySelectorAll('button')).toHaveLength(1)
        // jsdom keeps the expression with odd spaces in it.
        expect(style(dialog).width.replace(/[\s*]/g, '')).toBe('min(480px,calc(100vw-32px))')
        expect(style(body!).textAlign).toBe('center')
        expect(style(body!).paddingTop).toBe('24px')
        expect(style(footer!).paddingTop).toBe('64px')
        expect(style(sign).width).toBe('56px')
        expect(style(sign).borderRadius).toBe('50%')
        expect(style(sign).backgroundColor).toBe('rgb(255, 238, 237)')
        expect(style(sign).color).toBe('rgb(204, 37, 56)')
        expect(style(body!.querySelector('[data-pne-modal-sign] + div > div')!).fontSize).toBe('12px')
    })

    it('puts the glyph of the page into the circle and colours the sign of the other tones', () => {
        renderModal({icon: <svg data-testid='bin' />, subtitle: undefined, tone: 'info', variant: 'action'})
        const sign = document.querySelector<HTMLElement>('[data-pne-modal-sign]')!

        expect(sign.querySelector('[data-testid="bin"]')).not.toBeNull()
        expect(style(sign).backgroundColor).toBe('rgb(235, 243, 255)')
        expect(style(sign).color).toBe('rgb(2, 111, 215)')
    })

    it('draws the hairlines around a body of one row too: a window with content has both lines', () => {
        const {dialog} = renderModal()

        expect(dialog.hasAttribute('data-pne-modal-lines')).toBe(false)
    })

    it('marks a body with no buttons under it, whose lower edge is the padding of the window', () => {
        const withButtons = renderModal()
        expect(withButtons.body!.hasAttribute('data-pne-modal-last')).toBe(false)
        cleanup()

        const {body, footer} = renderModal({actions: undefined})
        expect(footer).toBeNull()
        expect(body!.getAttribute('data-pne-modal-last')).toBe('true')
    })
})
