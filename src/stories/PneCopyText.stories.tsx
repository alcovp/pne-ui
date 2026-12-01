import {Box, Stack, Typography} from '@mui/material'
import type {Meta, StoryObj} from '@storybook/react-webpack5'
import * as React from 'react'

import {PneCopyText} from '../index'

const meta: Meta<typeof PneCopyText> = {
    title: 'pne-ui/PneCopyText',
    component: PneCopyText,
}

export default meta

type Story = StoryObj<typeof PneCopyText>

/** A value copied by a click: the icon before it darkens under the pointer and turns into a check after a copy. */
export const Value: Story = {
    render: () => (
        <Stack sx={{gap: 2}}>
            <PneCopyText value='311056' failureMessage='Failed to copy text' />
            <PneCopyText
                value='ATManagerLoginC2QB4K'
                failureMessage='Failed to copy text'
                sx={{color: 'primary.main'}}
            />
        </Stack>
    ),
}

/** In a label and value row the value takes the whole cell, as on the order page. */
export const InARow: Story = {
    render: () => (
        <Box sx={{display: 'grid', gridTemplateColumns: '160px 1fr', maxWidth: 520, rowGap: 1}}>
            <Typography color='textSecondary'>Login</Typography>
            <PneCopyText value='ATManagerLoginC2QB4K' sx={{display: 'flex', width: '100%'}} />
            <Typography color='textSecondary'>E-mail</Typography>
            <PneCopyText value='ATEmailEZ3LF@mail.com' sx={{display: 'flex', width: '100%'}} />
        </Box>
    ),
}

/** Inside a sentence the value wraps with the words and the icon stays with its first character. */
export const InASentence: Story = {
    render: () => (
        <Typography sx={{maxWidth: 360}}>
            Unexpected error occurred. Please contact our support and provide them the error id{' '}
            <PneCopyText value='E-7F3A-29C1-6B0D-4C2E' inline iconSize={14} sx={{fontWeight: 600}} />
        </Typography>
    ),
}
