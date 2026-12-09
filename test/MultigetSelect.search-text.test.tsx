import * as React from 'react'
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react'

import {
    AbstractEntity,
    LinkedEntityTypeEnum,
    MultichoiceFilterTypeEnum,
    MultigetCriterion,
    MultigetSelect,
    MultigetSelectStoreProvider,
    SearchUIDefaults,
    SearchUIProvider,
} from '../src'

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}))

type GetMatchLinkedItemsRequest = Parameters<SearchUIDefaults['getMatchLinkedItems']>[0]

beforeEach(() => {
    Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: jest.fn().mockImplementation((query: string) => ({
            matches: false,
            media: query,
            onchange: null,
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            addListener: jest.fn(),
            removeListener: jest.fn(),
            dispatchEvent: jest.fn(),
        })),
    })
})

describe('MultigetSelect search text', () => {
    const gateCriterion: MultigetCriterion = {
        entityType: LinkedEntityTypeEnum.GATE,
        filterType: MultichoiceFilterTypeEnum.NONE,
        searchString: '',
        selectedItems: '',
        selectedItemNames: '',
        deselectedItems: '',
        deselectedItemNames: '',
    }

    it('searches and saves a pasted value without the spaces at its edges (#174531)', async () => {
        const getMatchLinkedItems = jest.fn(
            async (_request: GetMatchLinkedItemsRequest): Promise<AbstractEntity[]> => [],
        )
        const onSave = jest.fn()
        const {container} = render(
            <SearchUIProvider defaults={{getMatchLinkedItems}}>
                <MultigetSelectStoreProvider>
                    <MultigetSelect
                        actionsPlacement='inline'
                        linkedMultigetCriteria={[]}
                        multigetCriterion={gateCriterion}
                        onCancel={jest.fn()}
                        onSave={onSave}
                    />
                </MultigetSelectStoreProvider>
            </SearchUIProvider>,
        )
        const search = container.querySelector<HTMLInputElement>(
            'input[data-autotest="criterion-multiget-search"]',
        ) as HTMLInputElement

        await waitFor(() => {
            expect(getMatchLinkedItems).toHaveBeenCalled()
        })

        // As copied from a table cell: a no-break space before, a tab after.
        fireEvent.change(search, {target: {value: '\u00a03993\t'}})
        await waitFor(() => {
            expect(getMatchLinkedItems).toHaveBeenLastCalledWith(expect.objectContaining({searchString: '3993'}))
        })
        expect(search.value).toBe('\u00a03993\t')

        fireEvent.click(
            container.querySelector<HTMLButtonElement>(
                'button[data-autotest="criterion-multiget-search-label"][data-autotest-value="mid"]',
            ) as HTMLButtonElement,
        )
        await waitFor(() => {
            expect(getMatchLinkedItems).toHaveBeenLastCalledWith(expect.objectContaining({searchString: 'mid:3993'}))
        })

        fireEvent.click(screen.getByRole('button', {name: 'save'}))
        await waitFor(() => {
            expect(onSave).toHaveBeenCalledWith(expect.objectContaining({searchString: '3993'}))
        })
    })

    it('fills the list from the latest search only, though an earlier answer comes later (#174531)', async () => {
        let answerEmptySearch: (entities: AbstractEntity[]) => void = () => undefined
        const getMatchLinkedItems = jest.fn(
            (request: GetMatchLinkedItemsRequest): Promise<AbstractEntity[]> =>
                request.searchString === ''
                    ? new Promise(resolve => {
                          answerEmptySearch = resolve
                      })
                    : Promise.resolve([{id: 536433, displayName: '(536433) Pasted gate'}]),
        )
        const {container} = render(
            <SearchUIProvider defaults={{getMatchLinkedItems}}>
                <MultigetSelectStoreProvider>
                    <MultigetSelect
                        actionsPlacement='inline'
                        linkedMultigetCriteria={[]}
                        multigetCriterion={gateCriterion}
                        onCancel={jest.fn()}
                        onSave={jest.fn()}
                    />
                </MultigetSelectStoreProvider>
            </SearchUIProvider>,
        )
        const search = container.querySelector<HTMLInputElement>(
            'input[data-autotest="criterion-multiget-search"]',
        ) as HTMLInputElement
        const available = () =>
            Array.from(
                container.querySelectorAll('[data-autotest="criterion-multiget-add"]'),
                item => item.textContent ?? '',
            )

        await waitFor(() => {
            expect(getMatchLinkedItems).toHaveBeenCalledWith(expect.objectContaining({searchString: ''}))
        })

        // A value pasted while the first, empty search of the dialog is still on its way.
        fireEvent.change(search, {target: {value: '536433'}})
        await waitFor(() => {
            expect(available()).toEqual([expect.stringContaining('(536433) Pasted gate')])
        })

        await act(async () => {
            answerEmptySearch([
                {id: 700, displayName: '(700) First gate'},
                {id: 3993, displayName: '(3993) Second gate'},
            ])
        })

        expect(available()).toEqual([expect.stringContaining('(536433) Pasted gate')])
    })
})
