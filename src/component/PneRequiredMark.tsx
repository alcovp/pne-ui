import {Box} from '@mui/material'
import React from 'react'
import {resolvePneSemanticPalette} from '../createTheme'

/**
 * The mark of a required field for a label an application draws itself (a label beside the control, the
 * `label` of a field whose form validates on its own): a red `*` right after the text, as the `required`
 * of `PneField` and `PneTextField` draws it. It is a sign for the eye only and sets no attribute.
 */
export const PneRequiredMark = () => (
    <Box
        aria-hidden
        className='PneRequiredMark'
        component='span'
        sx={theme => ({color: resolvePneSemanticPalette(theme).field.helper.error})}
    >
        *
    </Box>
)

PneRequiredMark.displayName = 'PneRequiredMark'
