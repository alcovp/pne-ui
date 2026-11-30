import * as React from 'react'
import {Box, Stack, Typography, Button} from '@mui/material'
import {Meta, StoryObj} from '@storybook/react-webpack5'
import {PneField, PneModal, PneModalActions, PneSelect, PneTextField} from '../index'

export default {
    title: 'pne-ui/PneModal/UI Kit',
    component: PneModal,
    parameters: {controls: {disable: true}},
} as Meta<typeof PneModal>

type Story = StoryObj<typeof PneModal>

const CAPTION_SX = {color: 'text.secondary', fontSize: 11, lineHeight: '16px'} as const

// A window shown in the flow of the page, so several stand side by side as on the Figma sheet
// (StoryBook › pne-ui composites · v2 › PneModal). Product code opens a modal over the page.
const Specimen = ({
    caption,
    width = 320,
    ...props
}: {
    caption: string
    width?: number
} & Pick<
    React.ComponentProps<typeof PneModal>,
    'actions' | 'children' | 'subtitle' | 'hideCloseButton' | 'variant' | 'tone' | 'icon'
> & {
        title: string
    }) => (
    <Box>
        <Typography sx={{...CAPTION_SX, mb: 1}}>{caption}</Typography>
        <PneModal
            {...props}
            closeLabel='Close'
            modalProps={{
                disablePortal: true,
                disableScrollLock: true,
                hideBackdrop: true,
                sx: {inset: 'auto', position: 'relative', zIndex: 'auto'},
            }}
            onClose={() => undefined}
            open
            slotProps={{container: {sx: {minWidth: 0, position: 'static', transform: 'none', width}}}}
        />
    </Box>
)

// The buttons of a confirmation, as `usePneConfirm` renders them.
const decision = (confirm: string, danger = false) => (
    <PneModalActions
        primary={
            <Button color={danger ? 'error' : 'primary'} onClick={noop} size='medium' variant='contained'>
                {confirm}
            </Button>
        }
        secondary={
            <Button onClick={noop} size='medium' variant='soft'>
                Cancel
            </Button>
        }
    />
)

const BIN = (
    <svg
        fill='none'
        stroke='currentColor'
        strokeLinecap='round'
        strokeLinejoin='round'
        strokeWidth={1.5}
        viewBox='0 0 24 24'
    >
        <path d='M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 11.6a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4L17.5 7M10 11v5.5M14 11v5.5' />
    </svg>
)

/**
 * The UI Kit Action window (`variant="action"`): a decision on one action with nothing to fill in. Every
 * confirmation of `usePneConfirm` is one; a window with fields stays the default one.
 */
export const ActionWindows: Story = {
    render: () => (
        <Stack spacing={2} sx={{p: 3}}>
            <Typography sx={{fontSize: 14, color: 'text.secondary', maxWidth: 900}}>
                The window of a decision on one action: the cross alone at the top, the sign of the tone in a circle,
                the title and the text in the middle, the buttons at the right; no lines. Warning — a weighty step,
                danger — a destructive one (the bin only for a removal), info — a neutral message.
            </Typography>
            <Stack direction='row' sx={{alignItems: 'flex-start', flexWrap: 'wrap', gap: 3}}>
                <Specimen
                    actions={decision('Reset')}
                    caption='Warning'
                    title='Reset the password'
                    variant='action'
                    width={480}
                >
                    A link to set a new password will be sent to mail@example.com.
                </Specimen>
                <Specimen
                    actions={decision('Delete', true)}
                    caption='Danger: a removal'
                    icon={BIN}
                    title='Delete the key'
                    tone='danger'
                    variant='action'
                    width={480}
                >
                    Once deleted, the private key cannot be restored.
                </Specimen>
                <Specimen
                    actions={decision('Disable', true)}
                    caption='Danger: not a removal'
                    title='Disable the gate'
                    tone='danger'
                    variant='action'
                    width={480}
                >
                    Transactions through the gate 311056 stop at once; it can be enabled again later.
                </Specimen>
                <Specimen
                    actions={
                        <PneModalActions
                            primary={
                                <Button onClick={noop} size='medium' variant='contained'>
                                    OK
                                </Button>
                            }
                        />
                    }
                    caption='Info: an acknowledgement, a long value breaks anywhere'
                    title='The report is queued'
                    tone='info'
                    variant='action'
                    width={480}
                >
                    The report 9f2c1a7e-04b5-4c7d-9e3a-6b8d2f0a1c55_transactions_2026-12-01 will be sent to the
                    operations mailbox.
                </Specimen>
            </Stack>
        </Stack>
    ),
}

const noop = () => undefined

const CURRENCIES = ['EUR', 'USD', 'GBP'] as const

const AmountsForm = ({disabled, error}: {disabled?: boolean; error?: boolean}) => (
    <Stack spacing={2}>
        <PneField disabled={disabled} label='Currency'>
            <PneSelect onChange={noop} options={CURRENCIES} value='EUR' variant='filled' />
        </PneField>
        <PneField disabled={disabled} label='Minimal amount'>
            <PneTextField onChange={noop} value={error ? '1.00' : '2.00'} variant='filled' />
        </PneField>
        <PneField
            disabled={disabled}
            error={error}
            helperText={error ? 'Must be greater than the minimal amount' : undefined}
            label='Maximal amount'
        >
            <PneTextField onChange={noop} value={error ? '0.50' : '2.00'} variant='filled' />
        </PneField>
    </Stack>
)

const GATES = [
    ['Contoso Visa EUR 3DS', 'Card acquiring, 3-D Secure, settlement in EUR'],
    ['Fabrikam Mastercard USD', 'Card acquiring without 3-D Secure, settlement in USD'],
    ['Northwind Payouts GBP', 'Payouts to cards, daily settlement'],
    ['Adventure Works APM Wallet', 'Alternative payment method, redirect flow'],
    ['Tailspin Toys Visa EUR', 'Card acquiring, 3-D Secure, settlement in EUR'],
    ['Woodgrove Mastercard GBP', 'Card acquiring, settlement in GBP'],
] as const

export const Sheets: Story = {
    render: () => (
        <Stack spacing={4} sx={{p: 3}}>
            <Typography sx={{fontSize: 14, color: 'text.secondary', maxWidth: 900}}>
                The window of the UI Kit: a 16px-rounded card with 16px around its content, the title 18/26 SemiBold,
                the subtitle 12/16, a 32px close cross without a fill, hairlines that stop short of the edges. The
                header and the buttons stay, the body scrolls. The buttons of a modal are medium (32px); their order and
                layout follow the pne-ui conventions of PneModalActions.
            </Typography>
            <Stack direction='row' spacing={3} sx={{alignItems: 'flex-start', flexWrap: 'wrap', rowGap: 3}}>
                <Specimen
                    actions={
                        <PneModalActions
                            leading={
                                <Button color='error' onClick={noop} variant='text' size='medium'>
                                    Reset
                                </Button>
                            }
                            primary={
                                <Button variant='contained' onClick={noop} size='medium'>
                                    Apply
                                </Button>
                            }
                            secondary={
                                <Button onClick={noop} variant='soft' size='medium'>
                                    Cancel
                                </Button>
                            }
                        />
                    }
                    caption='Anatomy'
                    subtitle='Subtitle: context of the dialog'
                    title='Title of the dialog'
                >
                    Any content: text, a form, a table. The header and the actions stay, the body scrolls.
                </Specimen>
                <Specimen
                    actions={
                        <PneModalActions
                            primary={
                                <Button variant='contained' onClick={noop} size='medium'>
                                    Сохранить
                                </Button>
                            }
                            secondary={
                                <Button onClick={noop} variant='soft' size='medium'>
                                    Отмена
                                </Button>
                            }
                        />
                    }
                    caption='Ordinary actions'
                    title='Редактирование профиля'
                >
                    Проверьте данные перед сохранением изменений.
                </Specimen>
                <Specimen
                    actions={
                        <PneModalActions
                            primary={
                                <Button onClick={noop} variant='contained' color='error' size='medium'>
                                    Удалить
                                </Button>
                            }
                            secondary={
                                <Button onClick={noop} variant='soft' size='medium'>
                                    Отмена
                                </Button>
                            }
                        />
                    }
                    caption='Destructive actions'
                    title='Удаление ключа'
                >
                    После удаления приватный ключ нельзя будет восстановить.
                </Specimen>
                <Specimen
                    actions={
                        <PneModalActions
                            leading={
                                <Button onClick={noop} variant='soft' size='medium'>
                                    Отмена
                                </Button>
                            }
                            primary={
                                <Button variant='contained' onClick={noop} size='medium'>
                                    Далее
                                </Button>
                            }
                            secondary={
                                <Button onClick={noop} variant='soft' size='medium'>
                                    Назад
                                </Button>
                            }
                        />
                    }
                    caption='Wizard actions'
                    subtitle='Шаг 2 из 3'
                    title='Подключение терминала'
                >
                    Отмена относится ко всему процессу, а «Назад» и «Далее» управляют текущим шагом.
                </Specimen>
            </Stack>
            <Stack direction='row' spacing={3} sx={{alignItems: 'flex-start', flexWrap: 'wrap', rowGap: 3}}>
                <Specimen
                    actions={
                        <PneModalActions
                            primary={
                                <Button variant='contained' onClick={noop} size='medium'>
                                    Save
                                </Button>
                            }
                            secondary={
                                <Button onClick={noop} variant='soft' size='medium'>
                                    Cancel
                                </Button>
                            }
                        />
                    }
                    caption='Form'
                    hideCloseButton
                    subtitle='3 gates selected'
                    title='Min/max amounts'
                >
                    <AmountsForm error />
                </Specimen>
                <Specimen
                    actions={
                        <PneModalActions
                            primary={
                                <Button variant='contained' loading onClick={noop} size='medium'>
                                    Save
                                </Button>
                            }
                            secondary={
                                <Button disabled onClick={noop} variant='soft' size='medium'>
                                    Cancel
                                </Button>
                            }
                        />
                    }
                    caption='Busy: the fields and Cancel are disabled, Save is loading'
                    subtitle='3 gates selected'
                    title='Min/max amounts'
                >
                    <AmountsForm disabled />
                </Specimen>
                <Specimen
                    actions={
                        <PneModalActions
                            primary={
                                <Button variant='contained' onClick={noop} size='medium'>
                                    Apply
                                </Button>
                            }
                            secondary={
                                <Button onClick={noop} variant='soft' size='medium'>
                                    Cancel
                                </Button>
                            }
                        />
                    }
                    caption='Long content: the body scrolls, the header and the buttons stay'
                    subtitle='8 gates'
                    title='Selected gates'
                >
                    <Stack spacing={2} sx={{maxHeight: 200}}>
                        {GATES.map(([name, description]) => (
                            <Box key={name}>
                                <Box sx={{fontWeight: 500}}>{name}</Box>
                                <Box sx={{color: 'text.secondary', fontSize: 12, lineHeight: '16px'}}>
                                    {description}
                                </Box>
                            </Box>
                        ))}
                    </Stack>
                </Specimen>
                <Specimen caption='No buttons' title='Сведения о ключе'>
                    Окно без кнопок закрывается крестиком; нижний край тела — отступ окна.
                </Specimen>
            </Stack>
        </Stack>
    ),
}
