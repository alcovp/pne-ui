import {useMediaQuery} from '@mui/material'

/**
 * How many months a range calendar shows. MUI X picks its desktop calendar by a fine pointer, not by width,
 * and two of its months need about 625px, so up to 600px wide it shows one month: the boundary of the host's
 * own range pickers.
 */
export const useRangeCalendarMonths = (): 1 | 2 => (useMediaQuery('(max-width:600px)') ? 1 : 2)
