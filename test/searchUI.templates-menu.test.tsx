import * as React from 'react'
import {act, fireEvent, render, waitFor, within} from '@testing-library/react'

import {
    CriterionTypeEnum,
    overlayActions,
    PneConfirmProvider,
    SearchUIFilters,
    SearchUIProvider,
    type SearchUIDefaults,
    type SearchUITemplate,
} from '../src'
import {getSearchUIInitialSearchCriteria} from '../src/component/search-ui/filters/state/initial'
import {initialSearchUIDefaults} from '../src/component/search-ui/SearchUIProvider'

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, options?: Record<string, unknown>) => {
            const text = typeof options?.defaultValue === 'string' ? options.defaultValue : key
            return text.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => String(options?.[name] ?? ''))
        },
    }),
}))

const CONTEXT_NAME = 'templates-menu'
const SCOPE = 'orders'

const createTemplates = (...names: string[]): SearchUITemplate[] =>
    names.map(name => ({
        name,
        searchConditions: getSearchUIInitialSearchCriteria(initialSearchUIDefaults),
    }))

const renderMenu = (
    defaults: Partial<SearchUIDefaults> = {},
    options: {confirm?: boolean; contextName?: string} = {},
) => {
    const filters = (
        <SearchUIProvider
            defaults={{
                getSearchTemplates: jest.fn().mockResolvedValue(createTemplates('Alpha', 'Bravo', 'Charlie')),
                ...defaults,
            }}
        >
            <SearchUIFilters
                autoTestId={SCOPE}
                settingsContextName={options.contextName ?? CONTEXT_NAME}
                possibleCriteria={[]}
                onFiltersUpdate={jest.fn()}
                config={{hideShowFiltersButton: true}}
            />
        </SearchUIProvider>
    )

    return render(options.confirm ? <PneConfirmProvider>{filters}</PneConfirmProvider> : filters)
}

const trigger = () => document.body.querySelector<HTMLButtonElement>('[data-autotest="templates"]')!
const panel = () =>
    document.body.querySelector<HTMLElement>(`[data-autotest="templates-panel"][data-autotest-value="${SCOPE}"]`)
const templateNames = () =>
    Array.from(document.body.querySelectorAll<HTMLElement>('[data-autotest="select-template"]')).map(item =>
        item.getAttribute('title'),
    )
const selectItem = (name: string) =>
    document.body.querySelector<HTMLButtonElement>(`[data-autotest="select-template"][title="${name}"]`)!
const rowOf = (name: string) => selectItem(name).closest<HTMLElement>('[data-autotest="template-item"]')!
const defaultItem = () => document.body.querySelector<HTMLButtonElement>('[data-autotest="select-default-template"]')

const openMenu = async (expectedCount = 3) => {
    fireEvent.click(trigger())
    await waitFor(() => expect(templateNames()).toHaveLength(expectedCount))
    return panel() as HTMLElement
}

const pressAlt = (element: HTMLElement, key: 'ArrowUp' | 'ArrowDown') => {
    fireEvent.keyDown(element, {key, code: key, altKey: true})
}

describe('SearchUI templates menu', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    it('presents saved templates as a menu with the applied one checked', async () => {
        renderMenu()
        const menu = await openMenu()

        expect(trigger().getAttribute('aria-haspopup')).toBe('menu')
        expect(trigger().getAttribute('aria-controls')).toBe(menu.id)
        expect(menu.getAttribute('role')).toBe('menu')
        expect(
            within(menu)
                .getAllByRole('menuitemradio')
                .map(item => item.textContent),
        ).toEqual(['Default', 'Alpha', 'Bravo', 'Charlie'])

        fireEvent.click(selectItem('Bravo'))
        await waitFor(() => expect(trigger().textContent).toContain('Bravo'))

        await openMenu()
        expect(selectItem('Bravo').getAttribute('aria-checked')).toBe('true')
        expect(selectItem('Alpha').getAttribute('aria-checked')).toBe('false')
        expect(panel()?.querySelector('[data-autotest="update-template"]')?.textContent).toBe('Update “Bravo”')
    })

    it('draws the menu as the library dropdown panel with 32px rows', async () => {
        renderMenu()
        const list = await openMenu()
        const paper = list.closest('.MuiMenu-paper') as HTMLElement
        // jsdom does not weigh selectors against MUI's own: the rules of the element itself are read.
        const ownValues = (element: Element, property: string): string[] => {
            const classes = Array.from(element.classList).filter(name => name.startsWith('css-'))

            return Array.from(document.styleSheets)
                .flatMap(sheet => Array.from(sheet.cssRules))
                .filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
                .filter(rule => classes.some(name => rule.selectorText === `.${name}`))
                .map(rule => rule.style.getPropertyValue(property))
                .filter(value => value !== '')
        }

        expect(ownValues(paper, 'border-radius')).toContain('8px')
        expect(ownValues(paper, 'box-shadow').some(value => value.startsWith('inset 0 0 0 1px '))).toBe(true)
        expect(ownValues(selectItem('Alpha'), 'min-height')).toContain('32px')
        expect(ownValues(selectItem('Alpha'), 'padding')).toContain('6px 8px')
        expect(ownValues(selectItem('Alpha'), 'border-radius')).toContain('4px')
    })

    it('offers the handles once the host provides reorderSearchTemplates after mount', async () => {
        const getSearchTemplates = jest.fn().mockResolvedValue(createTemplates('Alpha', 'Bravo', 'Charlie'))
        const reorderSearchTemplates = jest.fn().mockResolvedValue(undefined)
        const filters = (defaults: Partial<SearchUIDefaults>) => (
            <SearchUIProvider defaults={{getSearchTemplates, ...defaults}}>
                <SearchUIFilters
                    autoTestId={SCOPE}
                    settingsContextName={CONTEXT_NAME}
                    possibleCriteria={[]}
                    onFiltersUpdate={jest.fn()}
                    config={{hideShowFiltersButton: true}}
                />
            </SearchUIProvider>
        )

        const {rerender} = render(filters({}))
        const menu = await openMenu()
        expect(menu.querySelector('[data-autotest="reorder-template"]')).toBeNull()

        // The host learned after mount that the server stores the order: the open menu follows.
        rerender(filters({reorderSearchTemplates}))
        await waitFor(() => expect(menu.querySelectorAll('[data-autotest="reorder-template"]')).toHaveLength(3))

        act(() => selectItem('Alpha').focus())
        pressAlt(selectItem('Alpha'), 'ArrowDown')
        expect(templateNames()).toEqual(['Bravo', 'Alpha', 'Charlie'])
        expect(reorderSearchTemplates).toHaveBeenCalledWith({
            contextName: CONTEXT_NAME,
            templateNames: ['Bravo', 'Alpha', 'Charlie'],
        })

        // Taking the callback away hides the handles again without touching the list.
        rerender(filters({}))
        await waitFor(() => expect(menu.querySelector('[data-autotest="reorder-template"]')).toBeNull())
        expect(templateNames()).toEqual(['Bravo', 'Alpha', 'Charlie'])
    })

    it('moves the focused template with Alt+Arrow keys and persists the whole order', async () => {
        const reorderSearchTemplates = jest.fn().mockResolvedValue(undefined)
        renderMenu({reorderSearchTemplates})
        await openMenu()

        act(() => selectItem('Alpha').focus())
        expect(selectItem('Alpha').getAttribute('aria-keyshortcuts')).toBe('Alt+ArrowUp Alt+ArrowDown')
        pressAlt(selectItem('Alpha'), 'ArrowDown')

        expect(templateNames()).toEqual(['Bravo', 'Alpha', 'Charlie'])
        expect(reorderSearchTemplates).toHaveBeenCalledWith({
            contextName: CONTEXT_NAME,
            templateNames: ['Bravo', 'Alpha', 'Charlie'],
        })
        await waitFor(() => expect(document.activeElement).toBe(selectItem('Alpha')))
        expect(document.body.querySelector('[aria-live="polite"]')?.textContent).toBe('Alpha: position 2 of 3')

        pressAlt(selectItem('Alpha'), 'ArrowUp')
        expect(templateNames()).toEqual(['Alpha', 'Bravo', 'Charlie'])

        // Already first: nothing to move and nothing to save.
        pressAlt(selectItem('Alpha'), 'ArrowUp')
        expect(reorderSearchTemplates).toHaveBeenCalledTimes(2)

        // Plain arrows keep moving focus through the menu instead of reordering.
        fireEvent.keyDown(selectItem('Alpha'), {key: 'ArrowDown', code: 'ArrowDown'})
        expect(templateNames()).toEqual(['Alpha', 'Bravo', 'Charlie'])
        expect(panel()).not.toBeNull()
    })

    it('restores the order and reports a failed save', async () => {
        const showTransientError = jest.spyOn(overlayActions, 'showTransientError').mockImplementation(() => undefined)
        jest.spyOn(console, 'error').mockImplementation(() => undefined)
        renderMenu({reorderSearchTemplates: jest.fn().mockRejectedValue(new Error('storage down'))})
        await openMenu()

        act(() => selectItem('Charlie').focus())
        pressAlt(selectItem('Charlie'), 'ArrowUp')
        expect(templateNames()).toEqual(['Alpha', 'Charlie', 'Bravo'])

        await waitFor(() => expect(templateNames()).toEqual(['Alpha', 'Bravo', 'Charlie']))
        expect(showTransientError).toHaveBeenCalledWith({
            message: 'Couldn’t save the order of the filter sets. Try again.',
        })
    })

    it('offers no reordering when the host cannot persist an order', async () => {
        renderMenu()
        const menu = await openMenu()

        expect(menu.querySelector('[data-autotest="reorder-template"]')).toBeNull()
        expect(selectItem('Alpha').hasAttribute('aria-keyshortcuts')).toBe(false)

        pressAlt(selectItem('Alpha'), 'ArrowDown')
        expect(templateNames()).toEqual(['Alpha', 'Bravo', 'Charlie'])
    })

    it('shows no grip for a single template', async () => {
        renderMenu({
            getSearchTemplates: jest.fn().mockResolvedValue(createTemplates('Alpha')),
            reorderSearchTemplates: jest.fn().mockResolvedValue(undefined),
        })
        const menu = await openMenu(1)

        expect(menu.querySelector('[data-autotest="reorder-template"]')).toBeNull()
    })

    it('asks before deleting when a confirm provider is mounted', async () => {
        const deleteSearchTemplate = jest.fn().mockResolvedValue(undefined)
        renderMenu({deleteSearchTemplate}, {confirm: true})
        await openMenu()

        fireEvent.click(rowOf('Bravo').querySelector('[data-autotest="remove-template"]') as HTMLElement)
        const dialog = await waitFor(() => {
            const result = document.body.querySelector<HTMLElement>(
                `[data-autotest="alert.container"][data-autotest-value="${SCOPE}"]`,
            )
            expect(result).not.toBeNull()
            return result as HTMLElement
        })
        expect(dialog.textContent).toContain('Filter set “Bravo” will be permanently deleted.')

        fireEvent.click(dialog.querySelector('[data-autotest="alert.button.cancel"]') as HTMLElement)
        await waitFor(() => expect(document.body.querySelector('[data-autotest="alert.container"]')).toBeNull())
        expect(deleteSearchTemplate).not.toHaveBeenCalled()

        await openMenu()
        fireEvent.click(rowOf('Bravo').querySelector('[data-autotest="remove-template"]') as HTMLElement)
        const confirmation = await waitFor(() => {
            const result = document.body.querySelector<HTMLElement>('[data-autotest="alert.container"]')
            expect(result).not.toBeNull()
            return result as HTMLElement
        })
        fireEvent.click(confirmation.querySelector('[data-autotest="alert.button.submit"]') as HTMLElement)

        await waitFor(() =>
            expect(deleteSearchTemplate).toHaveBeenCalledWith({
                contextName: CONTEXT_NAME,
                templateName: 'Bravo',
            }),
        )
    })

    it('saves the current filters into the applied template', async () => {
        const saveSearchTemplate = jest.fn().mockResolvedValue(undefined)
        renderMenu({saveSearchTemplate})
        await openMenu()
        fireEvent.click(selectItem('Charlie'))
        await waitFor(() => expect(trigger().textContent).toContain('Charlie'))

        await openMenu()
        fireEvent.click(panel()?.querySelector('[data-autotest="update-template"]') as HTMLElement)

        await waitFor(() =>
            expect(saveSearchTemplate).toHaveBeenCalledWith(
                expect.objectContaining({
                    contextName: CONTEXT_NAME,
                    templateName: 'Charlie',
                }),
            ),
        )
    })

    describe('new template name', () => {
        const openEditor = async () => {
            await openMenu()
            fireEvent.click(panel()?.querySelector('[data-autotest="create-template"]') as HTMLElement)
            const editor = await waitFor(() => {
                const result = document.body.querySelector<HTMLElement>(
                    `[data-autotest="template-editor"][data-autotest-value="${SCOPE}"]`,
                )
                expect(result).not.toBeNull()
                return result as HTMLElement
            })

            return {
                editor,
                name: within(editor).getByRole<HTMLInputElement>('textbox', {name: 'react.searchUI.template.name'}),
                create: within(editor).getByRole<HTMLButtonElement>('button', {name: 'create'}),
                form: editor.querySelector<HTMLFormElement>('form')!,
            }
        }

        it('checks and saves the name without the spaces around it', async () => {
            const searchTemplateExists = jest.fn().mockResolvedValue(false)
            const saveSearchTemplate = jest.fn().mockResolvedValue(undefined)
            renderMenu({searchTemplateExists, saveSearchTemplate})
            const {name, create} = await openEditor()

            fireEvent.change(name, {target: {value: '  Delta  '}})
            fireEvent.click(create)

            await waitFor(() =>
                expect(saveSearchTemplate).toHaveBeenCalledWith(
                    expect.objectContaining({
                        contextName: CONTEXT_NAME,
                        templateName: 'Delta',
                        template: expect.objectContaining({name: 'Delta'}),
                    }),
                ),
            )
            expect(searchTemplateExists).toHaveBeenCalledWith({contextName: CONTEXT_NAME, templateName: 'Delta'})
            await waitFor(() => expect(trigger().textContent).toContain('Delta'))
        })

        it('tells a taken name by its text without the spaces around it', async () => {
            const searchTemplateExists = jest.fn().mockResolvedValue(true)
            const saveSearchTemplate = jest.fn().mockResolvedValue(undefined)
            renderMenu({searchTemplateExists, saveSearchTemplate})
            const {editor, name, create} = await openEditor()

            fireEvent.change(name, {target: {value: ' Alpha '}})
            fireEvent.click(create)

            await waitFor(() =>
                expect(within(editor).getByRole('alert').textContent).toBe(
                    'react.searchUI.template.name.confirmRewrite',
                ),
            )
            expect(searchTemplateExists).toHaveBeenCalledWith({contextName: CONTEXT_NAME, templateName: 'Alpha'})
            expect(saveSearchTemplate).not.toHaveBeenCalled()
        })

        it('saves no template named with spaces alone', async () => {
            const searchTemplateExists = jest.fn().mockResolvedValue(false)
            const saveSearchTemplate = jest.fn().mockResolvedValue(undefined)
            renderMenu({searchTemplateExists, saveSearchTemplate})
            const {name, create, form} = await openEditor()

            fireEvent.change(name, {target: {value: '   '}})
            // The field holds no name, so its required check stops Create as for an untouched field.
            expect(name.value).toBe('')
            expect(name.validity.valueMissing).toBe(true)
            fireEvent.click(create)
            // A submit that gets past the browser's check saves nothing either.
            fireEvent.submit(form)
            await act(async () => {
                await Promise.resolve()
            })

            expect(searchTemplateExists).not.toHaveBeenCalled()
            expect(saveSearchTemplate).not.toHaveBeenCalled()
            expect(document.body.querySelector('[data-autotest="template-editor"]')).not.toBeNull()
        })

        it('stops a name longer than 128 characters before the server is asked', async () => {
            const searchTemplateExists = jest.fn().mockResolvedValue(false)
            const saveSearchTemplate = jest.fn().mockResolvedValue(undefined)
            renderMenu({searchTemplateExists, saveSearchTemplate})
            const {editor, name, create, form} = await openEditor()

            fireEvent.change(name, {target: {value: 'n'.repeat(129)}})
            // The name is kept as typed, with the reason under the field.
            expect(name.value).toHaveLength(129)
            expect(name.getAttribute('aria-invalid')).toBe('true')
            expect(editor.textContent).toContain('react.searchUI.template.name.tooLong')
            expect(create.disabled).toBe(true)
            // A submit that gets past the button asks nothing either.
            fireEvent.submit(form)
            await act(async () => {
                await Promise.resolve()
            })
            expect(searchTemplateExists).not.toHaveBeenCalled()
            expect(saveSearchTemplate).not.toHaveBeenCalled()

            // 128 characters fit; the spaces around the name do not count.
            const longestName = 'n'.repeat(128)
            fireEvent.change(name, {target: {value: ` ${longestName} `}})
            expect(editor.textContent).not.toContain('react.searchUI.template.name.tooLong')
            expect(create.disabled).toBe(false)
            fireEvent.click(create)

            await waitFor(() =>
                expect(saveSearchTemplate).toHaveBeenCalledWith(
                    expect.objectContaining({
                        templateName: longestName,
                    }),
                ),
            )
        })
    })

    it('marks the applied template once the filters change and discards the changes', async () => {
        const onFiltersUpdate = jest.fn()
        render(
            <SearchUIProvider
                defaults={{getSearchTemplates: jest.fn().mockResolvedValue(createTemplates('Alpha', 'Bravo'))}}
            >
                <SearchUIFilters
                    autoTestId={SCOPE}
                    settingsContextName={CONTEXT_NAME}
                    possibleCriteria={[CriterionTypeEnum.STATUS]}
                    onFiltersUpdate={onFiltersUpdate}
                    config={{hideShowFiltersButton: true}}
                />
            </SearchUIProvider>,
        )
        const modifiedDot = () => trigger().querySelector('[data-autotest="template-modified"]')
        const criteria = () =>
            Array.from(document.body.querySelectorAll('[data-autotest="criterion"]')).map(criterion =>
                criterion.getAttribute('data-autotest-value'),
            )

        await openMenu(2)
        fireEvent.click(selectItem('Alpha'))
        await waitFor(() => expect(trigger().textContent).toBe('Alpha'))
        expect(modifiedDot()).toBeNull()
        await openMenu(2)
        expect(panel()?.querySelector('[data-autotest="discard-template-changes"]')).toBeNull()
        fireEvent.keyDown(panel() as HTMLElement, {key: 'Escape', code: 'Escape'})

        fireEvent.click(document.body.querySelector('[data-autotest="add-filter"]') as HTMLElement)
        const addFilterOptions = await waitFor(() => {
            const listbox = document.body.querySelector<HTMLElement>(
                `[data-autotest="add-filter-options"][data-autotest-value="${SCOPE}"]`,
            )
            expect(listbox).not.toBeNull()
            return listbox as HTMLElement
        })
        fireEvent.click(within(addFilterOptions).getAllByRole('menuitem')[0])

        await waitFor(() => expect(modifiedDot()).not.toBeNull())
        expect(criteria()).toEqual([CriterionTypeEnum.STATUS])
        expect(trigger().textContent).toBe('Alpha, Unsaved changes')
        expect(trigger().getAttribute('title')).toBe('Alpha · Unsaved changes')

        await openMenu(2)
        fireEvent.click(panel()?.querySelector('[data-autotest="discard-template-changes"]') as HTMLElement)

        await waitFor(() => expect(modifiedDot()).toBeNull())
        expect(criteria()).toEqual([])
        expect(trigger().textContent).toBe('Alpha')
    })

    it('takes the dates of a loaded template as the strings the server sends', async () => {
        const conditions = getSearchUIInitialSearchCriteria(initialSearchUIDefaults)
        const withDates = (name: string, dateRangeSpecType: string) => ({
            name,
            searchConditions: {
                ...conditions,
                criteria: [CriterionTypeEnum.DATE_RANGE],
                dateRangeSpec: {
                    dateRangeSpecType,
                    dateFrom: 'Oct 22, 2026, 6:00:00 AM',
                    dateTo: 'Oct 23, 2026, 6:00:00 AM',
                    beforeCount: 1,
                },
            },
        })
        // An old template has no date range at all.
        const {dateRangeSpec: _omitted, ...bareConditions} = conditions
        const templates = [
            withDates('Independent', 'DATE_INDEPENDENT'),
            withDates('Exact', 'EXACTLY'),
            {name: 'Bare', searchConditions: bareConditions},
        ]
        render(
            <SearchUIProvider
                defaults={{getSearchTemplates: jest.fn().mockResolvedValue(templates as unknown as SearchUITemplate[])}}
            >
                <SearchUIFilters
                    autoTestId={SCOPE}
                    settingsContextName={`${CONTEXT_NAME}-string-dates`}
                    possibleCriteria={[CriterionTypeEnum.DATE_RANGE]}
                    predefinedCriteria={[CriterionTypeEnum.DATE_RANGE]}
                    onFiltersUpdate={jest.fn()}
                    config={{hideShowFiltersButton: true}}
                />
            </SearchUIProvider>,
        )

        await openMenu(3)
        fireEvent.click(selectItem('Bare'))
        await waitFor(() => expect(trigger().textContent).toBe('Bare'))

        await openMenu(3)
        fireEvent.click(selectItem('Independent'))
        await waitFor(() => expect(trigger().textContent).toBe('Independent'))

        await openMenu(3)
        fireEvent.click(selectItem('Exact'))
        await waitFor(() => expect(trigger().textContent).toBe('Exact'))
        const field = document.body.querySelector('[data-autotest="criterion-date-range"]')
        expect(field?.textContent?.replace(/[‎⁨⁩]/g, '')).toContain('22.10.2026')
    })

    describe('Default', () => {
        // Each test has its own context: SearchUI retains the filters per context between mounts.
        it('leads the menu and resets to the page defaults with an Undo that brings the template back', async () => {
            const showUndoSnackbar = jest.spyOn(overlayActions, 'showUndoSnackbar')
            renderMenu({}, {contextName: `${CONTEXT_NAME}-default-reset`})

            await openMenu()
            expect(defaultItem()?.getAttribute('aria-checked')).toBe('true')
            fireEvent.click(selectItem('Bravo'))
            await waitFor(() => expect(trigger().textContent).toBe('Bravo'))

            await openMenu()
            expect(defaultItem()?.getAttribute('aria-checked')).toBe('false')
            fireEvent.click(defaultItem() as HTMLButtonElement)

            await waitFor(() => expect(trigger().textContent).toBe('Saved filters'))
            expect(showUndoSnackbar).toHaveBeenCalledTimes(1)
            const {message, onUndo} = showUndoSnackbar.mock.calls[0][0]
            expect(message).toBe('Default filters restored')

            act(() => onUndo())
            await waitFor(() => expect(trigger().textContent).toBe('Bravo'))
        })

        it('offers no Undo when the filters already are the defaults', async () => {
            const showUndoSnackbar = jest.spyOn(overlayActions, 'showUndoSnackbar')
            renderMenu({}, {contextName: `${CONTEXT_NAME}-default-noop`})

            await openMenu()
            fireEvent.click(defaultItem() as HTMLButtonElement)
            await act(async () => undefined)

            expect(showUndoSnackbar).not.toHaveBeenCalled()
            expect(trigger().textContent).toBe('Saved filters')
        })

        it('replaces Clear all, which stays only where the templates menu is hidden', async () => {
            const renderFilters = (hideTemplatesSelect: boolean) =>
                render(
                    <SearchUIProvider
                        defaults={{getSearchTemplates: jest.fn().mockResolvedValue(createTemplates('Alpha'))}}
                    >
                        <SearchUIFilters
                            autoTestId={SCOPE}
                            settingsContextName={`${CONTEXT_NAME}-hidden-${hideTemplatesSelect}`}
                            possibleCriteria={[CriterionTypeEnum.STATUS]}
                            predefinedCriteria={[CriterionTypeEnum.STATUS]}
                            onFiltersUpdate={jest.fn()}
                            config={{
                                hideShowFiltersButton: true,
                                hideTemplatesSelect,
                                removablePredefinedCriteria: [CriterionTypeEnum.STATUS],
                            }}
                        />
                    </SearchUIProvider>,
                )
            const clearAll = () => document.body.querySelector('[data-autotest="clear-all"]')

            const withMenu = renderFilters(false)
            await waitFor(() => expect(document.body.querySelector('[data-autotest="templates"]')).not.toBeNull())
            expect(clearAll()).toBeNull()
            withMenu.unmount()

            renderFilters(true)
            await waitFor(() => expect(clearAll()).not.toBeNull())
            expect(document.body.querySelector('[data-autotest="templates"]')).toBeNull()
        })

        it('applies the defaults at once in manual mode, as choosing a template does', async () => {
            jest.spyOn(overlayActions, 'showUndoSnackbar').mockReturnValue('undo')
            const onFiltersUpdate = jest.fn()
            const yesterday: SearchUITemplate = {
                name: 'Yesterday',
                searchConditions: {
                    ...getSearchUIInitialSearchCriteria(initialSearchUIDefaults),
                    criteria: [CriterionTypeEnum.DATE_RANGE],
                    dateRangeSpec: {dateRangeSpecType: 'YESTERDAY', dateFrom: null, dateTo: null, beforeCount: 1},
                },
            }
            render(
                <SearchUIProvider defaults={{getSearchTemplates: jest.fn().mockResolvedValue([yesterday])}}>
                    <SearchUIFilters
                        autoTestId={SCOPE}
                        settingsContextName={`${CONTEXT_NAME}-default-manual`}
                        possibleCriteria={[CriterionTypeEnum.DATE_RANGE]}
                        predefinedCriteria={[CriterionTypeEnum.DATE_RANGE]}
                        onFiltersUpdate={onFiltersUpdate}
                        config={{hideShowFiltersButton: true, manualSearch: true}}
                    />
                </SearchUIProvider>,
            )
            await waitFor(() => expect(onFiltersUpdate).toHaveBeenCalledTimes(1))

            await openMenu(1)
            fireEvent.click(selectItem('Yesterday'))
            await waitFor(() => expect(onFiltersUpdate).toHaveBeenCalledTimes(2))

            await openMenu(1)
            fireEvent.click(defaultItem() as HTMLButtonElement)
            await waitFor(() => expect(onFiltersUpdate).toHaveBeenCalledTimes(3))
            expect(trigger().textContent).toBe('Saved filters')
        })
    })

    describe('search', () => {
        const LONG_LIST = [
            'Alpha',
            'Bravo',
            'Charlie',
            'Delta',
            'Echo',
            'Foxtrot',
            'Golf',
            'Hotel',
            'India',
            'Bravo EU',
        ]
        const searchField = () => document.body.querySelector<HTMLInputElement>('[data-autotest="template-search"]')
        const renderLongMenu = (defaults: Partial<SearchUIDefaults> = {}) =>
            renderMenu({
                getSearchTemplates: jest.fn().mockResolvedValue(createTemplates(...LONG_LIST)),
                reorderSearchTemplates: jest.fn().mockResolvedValue(undefined),
                ...defaults,
            })

        it('keeps short lists without a search field', async () => {
            renderMenu()
            await openMenu()

            expect(searchField()).toBeNull()
        })

        it('filters a long list in place and pauses reordering meanwhile', async () => {
            const getSearchTemplates = jest.fn().mockResolvedValue(createTemplates(...LONG_LIST))
            renderLongMenu({getSearchTemplates})
            const menu = await openMenu(LONG_LIST.length)

            await waitFor(() => expect(document.activeElement).toBe(searchField()))
            expect(searchField()?.getAttribute('aria-label')).toBe('Search saved filters')
            expect(menu.querySelectorAll('[data-autotest="reorder-template"]')).toHaveLength(LONG_LIST.length)

            fireEvent.change(searchField() as HTMLInputElement, {target: {value: '  bRAvo '}})

            expect(templateNames()).toEqual(['Bravo', 'Bravo EU'])
            expect(menu.querySelector('[data-autotest="reorder-template"]')).toBeNull()
            expect(selectItem('Bravo').hasAttribute('aria-keyshortcuts')).toBe(false)
            pressAlt(selectItem('Bravo'), 'ArrowDown')
            expect(templateNames()).toEqual(['Bravo', 'Bravo EU'])

            fireEvent.change(searchField() as HTMLInputElement, {target: {value: 'zulu'}})
            expect(templateNames()).toEqual([])
            expect(menu.querySelector('[data-autotest="template-search-empty"]')?.textContent).toBe(
                'No saved filters match',
            )
            // Filtering happens in the browser: the list was loaded once.
            expect(getSearchTemplates).toHaveBeenCalledTimes(1)
        })

        it('moves between the field and the list and applies the first match with Enter', async () => {
            renderLongMenu()
            await openMenu(LONG_LIST.length)
            await waitFor(() => expect(document.activeElement).toBe(searchField()))

            fireEvent.change(searchField() as HTMLInputElement, {target: {value: 'o'}})
            // Typed characters stay in the field instead of jumping to a matching menu item.
            fireEvent.keyDown(searchField() as HTMLInputElement, {key: 'o', code: 'KeyO'})
            expect(document.activeElement).toBe(searchField())

            fireEvent.keyDown(searchField() as HTMLInputElement, {key: 'ArrowDown', code: 'ArrowDown'})
            expect(document.activeElement).toBe(selectItem('Bravo'))
            fireEvent.keyDown(selectItem('Bravo'), {key: 'ArrowUp', code: 'ArrowUp'})
            expect(document.activeElement).toBe(searchField())

            fireEvent.change(searchField() as HTMLInputElement, {target: {value: 'hot'}})
            fireEvent.keyDown(searchField() as HTMLInputElement, {key: 'Enter', code: 'Enter'})

            await waitFor(() => expect(trigger().textContent).toContain('Hotel'))
            await openMenu(LONG_LIST.length)
            expect(searchField()?.value).toBe('')
        })

        it('walks from the field through Default into the list and back', async () => {
            renderLongMenu()
            await openMenu(LONG_LIST.length)
            await waitFor(() => expect(document.activeElement).toBe(searchField()))

            fireEvent.keyDown(searchField() as HTMLInputElement, {key: 'ArrowDown', code: 'ArrowDown'})
            expect(document.activeElement).toBe(defaultItem())
            fireEvent.keyDown(defaultItem() as HTMLButtonElement, {key: 'ArrowDown', code: 'ArrowDown'})
            expect(document.activeElement).toBe(selectItem('Alpha'))
            // Up from the first template stops on Default instead of skipping to the field.
            fireEvent.keyDown(selectItem('Alpha'), {key: 'ArrowUp', code: 'ArrowUp'})
            expect(document.activeElement).toBe(defaultItem())
            // Up from Default goes to the field, not around to the bottom of the menu.
            fireEvent.keyDown(defaultItem() as HTMLButtonElement, {key: 'ArrowUp', code: 'ArrowUp'})
            expect(document.activeElement).toBe(searchField())
        })
    })
})

describe('SearchUI templates menu dragging', () => {
    const rect = (left: number, top: number, width: number, height: number): DOMRect => ({
        x: left,
        y: top,
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height,
        toJSON: () => ({}),
    })

    const pointer = (target: Element, type: string, clientX: number, clientY: number) => {
        const event = new MouseEvent(type, {bubbles: true, cancelable: true, button: 0, clientX, clientY})
        Object.defineProperties(event, {
            pointerId: {value: 1},
            pointerType: {value: 'touch'},
            isPrimary: {value: true},
        })
        fireEvent(target, event)
    }

    beforeEach(() => {
        localStorage.clear()
        jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
            const list = this.closest('[data-rfd-droppable-id]')
            if (this.hasAttribute('data-rfd-draggable-id') && list) {
                const index = Array.from(list.querySelectorAll('[data-rfd-draggable-id]')).indexOf(this)
                return rect(100, 100 + index * 40, 300, 40)
            }
            return rect(100, 100, 300, 400)
        })
        jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
        jest.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
        jest.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(300)
        jest.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(400)
        jest.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024)
        jest.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(768)
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    it('drops a template dragged by its grip at the new position', async () => {
        const reorderSearchTemplates = jest.fn().mockResolvedValue(undefined)
        renderMenu({reorderSearchTemplates})
        await openMenu()

        const grip = rowOf('Alpha').querySelector<HTMLElement>('[data-autotest="reorder-template"]')!
        expect(grip.getAttribute('aria-hidden')).toBe('true')
        expect(grip.style.touchAction).toBe('none')

        pointer(grip, 'pointerdown', 110, 120)
        pointer(grip, 'pointermove', 110, 125)
        await waitFor(() => expect(rowOf('Alpha').style.position).toBe('fixed'))
        pointer(grip, 'pointermove', 170, 200)
        // The lifted row follows the pointer vertically only.
        await waitFor(() => expect(rowOf('Alpha').style.transform).toBe('translate(0px, 80px)'))
        // Back on the start column: the drop lands without an animation, which jsdom never finishes.
        pointer(grip, 'pointermove', 110, 200)
        pointer(grip, 'pointerup', 110, 200)
        fireEvent.click(grip)

        await waitFor(() =>
            expect(reorderSearchTemplates).toHaveBeenCalledWith({
                contextName: CONTEXT_NAME,
                templateNames: ['Bravo', 'Charlie', 'Alpha'],
            }),
        )
        expect(templateNames()).toEqual(['Bravo', 'Charlie', 'Alpha'])
        expect(panel()).not.toBeNull()
    })
})
