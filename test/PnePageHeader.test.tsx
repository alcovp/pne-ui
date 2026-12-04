import AddIcon from '@mui/icons-material/Add'
import {Button, IconButton, ToggleButton, ToggleButtonGroup} from '@mui/material'
import {act, fireEvent, render, screen, within} from '@testing-library/react'
import * as React from 'react'

import {
    PAYNET_LEFT_MENU_PAGE_HEADER_INSET,
    PNE_PAGE_HEADER_HEIGHT_VARIABLE,
    PnePageHeader,
    PneThemeProvider,
    type PneBreadcrumbItem,
    type Skin,
} from '../src'

const createMatchMedia =
    (matches: boolean) =>
    (query: string): MediaQueryList => ({
        addEventListener: jest.fn(),
        addListener: jest.fn(),
        dispatchEvent: jest.fn(),
        matches,
        media: query,
        onchange: null,
        removeEventListener: jest.fn(),
        removeListener: jest.fn(),
    })

const listTrail: readonly PneBreadcrumbItem[] = [
    {id: 'settings', label: 'Settings', type: 'text'},
    {id: 'users', label: 'Users', type: 'text'},
    {id: 'merchants', label: 'Merchants', type: 'text'},
]

const gateTrail: readonly PneBreadcrumbItem[] = [
    {href: '/paynet-ui/react-settings', id: 'settings', label: 'Settings', type: 'link'},
    {href: '/paynet-ui/settings/react-gates', id: 'gates', label: 'Gates', type: 'link'},
    {id: 'gate', label: 'Gate', type: 'text'},
]

const gateTabTrail: readonly PneBreadcrumbItem[] = [
    {href: '/paynet-ui/react-settings', id: 'settings', label: 'Settings', type: 'link'},
    {href: '/paynet-ui/settings/react-gates', id: 'gates', label: 'Gates', type: 'link'},
    {href: '/paynet-ui/settings/react-gates/view/id/311056', id: 'gate', label: 'Gate', type: 'link'},
    {id: 'properties', label: 'Properties', type: 'text'},
]

const ordersLink = {
    autoTestId: 'order-search-btn',
    href: '/paynet-ui/react-orders?order_entity_id=311056',
    label: 'Orders',
}

describe('PnePageHeader', () => {
    const originalMatchMedia = window.matchMedia
    const originalClipboard = navigator.clipboard

    beforeEach(() => {
        Object.defineProperty(window, 'matchMedia', {configurable: true, value: createMatchMedia(false)})
    })

    afterEach(() => {
        Object.defineProperty(window, 'matchMedia', {configurable: true, value: originalMatchMedia})
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: originalClipboard})
        document.documentElement.style.removeProperty(PNE_PAGE_HEADER_HEIGHT_VARIABLE)
    })

    it('draws one row of the trail and the actions, the last crumb naming the page', () => {
        render(
            <PnePageHeader
                breadcrumbs={listTrail}
                actions={<button type='button'>New merchant</button>}
                labels={{breadcrumbs: 'Path'}}
                autoTestId='itemDetailsPageHeader'
            />,
        )

        const navigation = screen.getByRole('navigation', {name: 'Path'})
        const row = navigation.closest('[data-pne-page-header-row="true"]') as HTMLElement
        expect(row.getAttribute('data-autotest')).toBe('itemDetailsPageHeader')
        expect(within(navigation).getByText('Merchants').closest('[aria-current="page"]')).not.toBeNull()
        const actions = row.querySelector('[data-pne-page-header-actions="true"]') as HTMLElement
        expect(within(actions).getByRole('button', {name: 'New merchant'})).not.toBeNull()
        expect(row.querySelector('h1, h2')).toBeNull()
    })

    it("gives the row's locator a value when the page has one", () => {
        const {container} = render(
            <PnePageHeader breadcrumbs={listTrail} autoTestId='order-header' autoTestValue={123} />,
        )
        const row = container.querySelector('[data-pne-page-header-row="true"]') as HTMLElement
        expect(row.getAttribute('data-autotest')).toBe('order-header')
        expect(row.getAttribute('data-autotest-value')).toBe('123')
    })

    it("keeps the row at its height around a checkbox: the hit area reaches into the row's padding", () => {
        render(<PnePageHeader breadcrumbs={listTrail} actions={<input type='checkbox' aria-label='Ignore gates' />} />)
        const rules = [...document.styleSheets].flatMap(sheet => [...sheet.cssRules]) as CSSStyleRule[]
        const small = rules.find(rule => rule.selectorText?.includes('.MuiCheckbox-sizeSmall'))
        const medium = rules.find(rule => rule.selectorText?.includes('.MuiCheckbox-sizeMedium'))
        expect(small?.style.getPropertyValue('margin-block')).toBe('-3px')
        expect(medium?.style.getPropertyValue('margin-block')).toBe('-5px')
    })

    it('leaves out the actions row part when the page has no actions', () => {
        const {container} = render(<PnePageHeader breadcrumbs={listTrail} />)

        expect(container.querySelector('[data-pne-page-header-actions="true"]')).toBeNull()
    })

    it("puts the entity's id and name into its crumb on its own page, the id copied on click", async () => {
        const writeText = jest.fn(() => Promise.resolve())
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText}})

        render(
            <PnePageHeader
                breadcrumbs={gateTrail}
                entity={{crumbId: 'gate', id: '311056', link: ordersLink, name: 'Gate name'}}
                labels={{breadcrumbs: 'Path', copy: 'Copy to clipboard'}}
            />,
        )

        const navigation = screen.getByRole('navigation', {name: 'Path'})
        expect(within(navigation).queryByText('Gate')).toBeNull()
        expect(within(navigation).getByText('Gate name')).not.toBeNull()
        const copyButton = navigation.querySelector('[data-autotest="copy-entity-id"]') as HTMLElement
        expect(copyButton.textContent).toBe('311056')

        await act(async () => {
            fireEvent.click(copyButton)
        })
        expect(writeText).toHaveBeenCalledWith('311056')

        const link = within(navigation).getByRole('link', {name: 'Orders'})
        expect(link.getAttribute('href')).toBe(ordersLink.href)
        expect(link.getAttribute('data-autotest')).toBe('order-search-btn')
        expect(link.closest('[data-pne-breadcrumb-keep="true"]')).not.toBeNull()
    })

    it("keeps the entity's crumb a link to the entity on the pages of its tabs", () => {
        render(
            <PnePageHeader
                breadcrumbs={gateTabTrail}
                entity={{crumbId: 'gate', id: '311056', link: ordersLink, name: 'Gate name'}}
                labels={{breadcrumbs: 'Path'}}
            />,
        )

        const navigation = screen.getByRole('navigation', {name: 'Path'})
        // The name alone is the link: the id before it copies, the orders link after it leads elsewhere, and
        // neither takes the underline of the crumb's link.
        const entityCrumb = within(navigation).getByRole('link', {name: 'Gate name'})
        expect(entityCrumb.getAttribute('href')).toBe('/paynet-ui/settings/react-gates/view/id/311056')
        const copyButton = navigation.querySelector('[data-autotest="copy-entity-id"]') as HTMLElement
        expect(copyButton.textContent).toBe('311056')
        expect(entityCrumb.contains(copyButton)).toBe(false)
        const ordersAnchor = within(navigation).getByRole('link', {name: 'Orders'})
        expect(entityCrumb.contains(ordersAnchor)).toBe(false)
        const place = entityCrumb.closest('[data-pne-breadcrumb-keep="true"]') as HTMLElement
        expect(place.contains(copyButton)).toBe(true)
        expect(place.contains(ordersAnchor)).toBe(true)
        expect(copyButton.compareDocumentPosition(entityCrumb) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
        expect(within(navigation).getByText('Properties').closest('[aria-current="page"]')).not.toBeNull()
    })

    it('answers a copy in the icon itself, a check for 1.5 s, and raises a message only when the clipboard refuses', async () => {
        jest.useFakeTimers()
        const writeText = jest.fn(() => Promise.resolve())
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText}})
        const overlay = jest.requireActual('../src/component/overlay/overlayStore').overlayActions
        const showInfo = jest.spyOn(overlay, 'showInfo').mockImplementation(() => undefined)
        const {useOverlayStore} = jest.requireActual('../src/component/overlay/snackbarQueue')
        useOverlayStore.getState().clearSnackbars()
        const execCommand = Object.getOwnPropertyDescriptor(document, 'execCommand')
        try {
            render(
                <PnePageHeader
                    breadcrumbs={gateTrail}
                    entity={{crumbId: 'gate', id: '311056', name: 'Gate name'}}
                    labels={{breadcrumbs: 'Path', copyFailed: 'Failed to copy text'}}
                />,
            )
            const navigation = screen.getByRole('navigation', {name: 'Path'})
            const icon = () => navigation.querySelector('[data-pne-copy-icon="true"]') as HTMLElement
            expect(icon().getAttribute('data-copied')).toBeNull()

            await act(async () => {
                fireEvent.click(navigation.querySelector('[data-autotest="copy-entity-id"]') as HTMLElement)
            })
            expect(writeText).toHaveBeenCalledWith('311056')
            expect(icon().getAttribute('data-copied')).toBe('true')
            expect(showInfo).not.toHaveBeenCalled()

            await act(async () => {
                jest.advanceTimersByTime(1500)
            })
            expect(icon().getAttribute('data-copied')).toBeNull()

            writeText.mockImplementation(() => Promise.reject(new Error('denied')))
            Object.defineProperty(document, 'execCommand', {configurable: true, value: () => false})
            await act(async () => {
                fireEvent.click(navigation.querySelector('[data-autotest="copy-entity-id"]') as HTMLElement)
            })
            expect(icon().getAttribute('data-copied')).toBeNull()
            expect(useOverlayStore.getState().snackbars).toEqual([
                expect.objectContaining({message: 'Failed to copy text', variant: 'error', autoHideMs: 5000}),
            ])
        } finally {
            showInfo.mockRestore()
            useOverlayStore.getState().clearSnackbars()
            if (execCommand) Object.defineProperty(document, 'execCommand', execCommand)
            else delete (document as {execCommand?: unknown}).execCommand
            jest.useRealTimers()
        }
    })

    it("copies the id from an entity's crumb in the middle of the trail when the entity has no page to link to", async () => {
        const writeText = jest.fn(() => Promise.resolve())
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText}})
        const cmsTrail: readonly PneBreadcrumbItem[] = [
            {href: '/paynet-ui/react-settings', id: 'settings', label: 'Settings', type: 'link'},
            {
                href: '/paynet-ui/settings/customer-management/list',
                id: 'cms',
                label: 'Customer management',
                type: 'link',
            },
            {id: 'merchant', label: 'Merchant', type: 'text'},
            {id: 'customers', label: 'Customers', type: 'text'},
        ]

        render(
            <PnePageHeader
                breadcrumbs={cmsTrail}
                entity={{crumbId: 'merchant', id: '2692', name: 'Shop'}}
                labels={{breadcrumbs: 'Path'}}
            />,
        )

        const copyButton = screen
            .getByRole('navigation', {name: 'Path'})
            .querySelector('[data-autotest="copy-entity-id"]') as HTMLElement
        expect(copyButton.textContent).toBe('2692')
        await act(async () => {
            fireEvent.click(copyButton)
        })
        expect(writeText).toHaveBeenCalledWith('2692')
    })

    it("copies the id beside an entity's crumb that links to the entity's page: the id stands outside the link", async () => {
        const writeText = jest.fn(() => Promise.resolve())
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText}})
        const editTrail: readonly PneBreadcrumbItem[] = [
            {href: '/paynet-ui/settings/react-employees', id: 'employees', label: 'Employees', type: 'link'},
            {
                href: '/paynet-ui/settings/users/react-employee/view/id/2878',
                id: 'employee',
                label: 'Employee',
                type: 'link',
            },
        ]

        render(
            <PnePageHeader
                breadcrumbs={editTrail}
                entity={{crumbId: 'employee', id: '2878', name: 'ErwinManager-Support'}}
                labels={{breadcrumbs: 'Path'}}
            />,
        )

        const trail = screen.getByRole('navigation', {name: 'Path'})
        const copyButton = trail.querySelector('[data-autotest="copy-entity-id"]') as HTMLElement
        expect(copyButton.textContent).toBe('2878')
        const name = screen.getByText('ErwinManager-Support')
        expect(window.getComputedStyle(name).fontWeight).toBe('700')
        expect(name.closest('a')?.getAttribute('href')).toBe('/paynet-ui/settings/users/react-employee/view/id/2878')
        expect(copyButton.closest('a')).toBeNull()
        await act(async () => {
            fireEvent.click(copyButton)
        })
        expect(writeText).toHaveBeenCalledWith('2878')
    })

    it("keeps the crumb's own label as the link when the entity has no name", () => {
        render(
            <PnePageHeader
                breadcrumbs={gateTabTrail}
                entity={{crumbId: 'gate', id: '311056'}}
                labels={{breadcrumbs: 'Path'}}
            />,
        )

        const navigation = screen.getByRole('navigation', {name: 'Path'})
        const entityCrumb = within(navigation).getByRole('link', {name: 'Gate'})
        expect(entityCrumb.getAttribute('href')).toBe('/paynet-ui/settings/react-gates/view/id/311056')
        const copyButton = navigation.querySelector('[data-autotest="copy-entity-id"]') as HTMLElement
        expect(copyButton.textContent).toBe('311056')
        expect(entityCrumb.contains(copyButton)).toBe(false)
    })

    it('publishes its height for what sticks under it, 0 when it scrolls with the page', () => {
        const html = document.documentElement
        const {rerender, unmount} = render(<PnePageHeader breadcrumbs={listTrail} />)
        expect(html.style.getPropertyValue(PNE_PAGE_HEADER_HEIGHT_VARIABLE)).toMatch(/^\d+px$/)

        rerender(<PnePageHeader breadcrumbs={listTrail} sticky={false} />)
        expect(html.style.getPropertyValue(PNE_PAGE_HEADER_HEIGHT_VARIABLE)).toBe('0px')

        unmount()
        expect(html.style.getPropertyValue(PNE_PAGE_HEADER_HEIGHT_VARIABLE)).toBe('')
    })

    it('sticks to the top unless told otherwise', () => {
        const {container, rerender} = render(<PnePageHeader breadcrumbs={listTrail} />)
        const root = container.querySelector('[data-pne-page-header="true"]') as HTMLElement
        expect(getComputedStyle(root).position).toBe('sticky')

        rerender(<PnePageHeader breadcrumbs={listTrail} sticky={false} />)
        expect(getComputedStyle(root).position).toBe('relative')
    })

    it('leaves room for the Paynet menu button on narrow screens', () => {
        const {container} = render(
            <PnePageHeader breadcrumbs={listTrail} menuInset={PAYNET_LEFT_MENU_PAGE_HEADER_INSET} />,
        )
        const row = container.querySelector('[data-pne-page-header-row="true"]') as HTMLElement
        const rule = [...document.styleSheets]
            .flatMap(sheet => [...sheet.cssRules])
            .find(
                candidate =>
                    candidate instanceof CSSMediaRule &&
                    candidate.conditionText.replace(/\s/g, '') === '(max-width:1080px)' &&
                    [...candidate.cssRules].some(inner =>
                        row.className.split(' ').some(name => (inner as CSSStyleRule).selectorText?.includes(name)),
                    ),
            ) as CSSMediaRule | undefined
        expect(rule).toBeDefined()
        expect((rule?.cssRules[0] as CSSStyleRule).style.getPropertyValue('padding-left')).toBe('56px')
    })

    it('draws the controls of the row 32px high, and leaves the same controls outside the row as the page sized them', () => {
        render(
            <PneThemeProvider skin={{experimentalColor: '#026fd7'} as Skin}>
                <PnePageHeader
                    breadcrumbs={listTrail}
                    actions={
                        <>
                            <Button size='large'>Create</Button>
                            <IconButton size='large' aria-label='Add'>
                                <AddIcon />
                            </IconButton>
                            <ToggleButtonGroup value='list' aria-label='View'>
                                <ToggleButton value='list'>List</ToggleButton>
                                <ToggleButton value='sync'>Sync</ToggleButton>
                            </ToggleButtonGroup>
                        </>
                    }
                />
                <Button size='large'>Elsewhere</Button>
            </PneThemeProvider>,
        )

        const heightOf = (element: HTMLElement) => {
            const style = window.getComputedStyle(element)
            return style.getPropertyValue('min-height') || style.getPropertyValue('height')
        }
        expect(heightOf(screen.getByRole('button', {name: 'Create'}))).toBe('32px')
        expect(window.getComputedStyle(screen.getByRole('button', {name: 'Add'})).getPropertyValue('height')).toBe(
            '32px',
        )
        expect(heightOf(screen.getByRole('group', {name: 'View'}))).toBe('32px')
        expect(heightOf(screen.getByRole('button', {name: 'Elsewhere'}))).toBe('40px')
    })
})
