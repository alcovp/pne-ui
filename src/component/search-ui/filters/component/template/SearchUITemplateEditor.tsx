import React, {use, useId, useState} from 'react'
import {Alert, Collapse, Button} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {useSearchUIFiltersStore} from '../../state/store'
import PneModal from '../../../../PneModal'
import PneModalActions from '../../../../PneModalActions'
import PneTextField from '../../../../PneTextField'
import {SearchUIDefaultsContext} from '../../../SearchUIProvider'
import {createAutoTestAttributes} from '../../../../AutoTestAttribute'
import {useSearchUIAutoTestScope} from '../../AutoTestScope'

const TEMPLATE_EDITOR_AUTOTEST_ID = 'template-editor'
const CLOSE_TEMPLATE_EDITOR_AUTOTEST_ID = 'close-template-editor'
/** The server keeps a template name in 128 characters; a longer one fails there with an unexplained error. */
const TEMPLATE_NAME_MAX_LENGTH = 128

interface IProps {
    open: boolean
    onClose: () => void
}

/**
 * Names a new template made of the current filters. The name starts empty on every
 * open because the owner remounts the editor per session.
 */
const SearchUITemplateEditor = (props: IProps) => {
    const {open, onClose} = props

    const createTemplate = useSearchUIFiltersStore(s => s.createTemplate)
    const settingsContextName = useSearchUIFiltersStore(s => s.settingsContextName)

    const {t} = useTranslation()
    const autoTestScope = useSearchUIAutoTestScope()?.scope
    const createFormId = useId()
    const templateEditorId = useId()
    const [templateName, setTemplateName] = useState('')
    const [showFeedback, setShowFeedback] = useState(false)
    const {searchTemplateExists} = use(SearchUIDefaultsContext)

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        // Spaces alone are no name: the field stays empty, and its required check stops the form.
        const value = event.target.value
        setTemplateName(value.trim() === '' ? '' : value)
        setShowFeedback(false)
    }

    // The spaces around a name are not a part of it, so they do not count either.
    const nameTooLong = templateName.trim().length > TEMPLATE_NAME_MAX_LENGTH

    const handleCreate = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        // The spaces around a name are not a part of it, so the check and the save take it without them.
        const name = templateName.trim()
        if (name === '' || nameTooLong) {
            return
        }

        searchTemplateExists({
            contextName: settingsContextName,
            templateName: name,
        })
            .then(templateExists => {
                if (templateExists) {
                    setShowFeedback(true)
                } else {
                    createTemplate(name)
                    onClose()
                }
            })
            .catch(console.error)
    }

    return (
        <PneModal
            actions={
                <PneModalActions
                    secondary={
                        <Button size='medium' type={'button'} variant='soft' onClick={onClose}>
                            {t('cancel')}
                        </Button>
                    }
                    primary={
                        <Button
                            variant='contained'
                            size='medium'
                            type='submit'
                            form={createFormId}
                            disabled={nameTooLong}
                        >
                            {t('create')}
                        </Button>
                    }
                />
            }
            open={open}
            onClose={onClose}
            title={t('react.searchUI.template.newModal.title')}
            closeLabel={t('close', {defaultValue: 'Close'})}
            slotProps={{
                container: {
                    ...createAutoTestAttributes(TEMPLATE_EDITOR_AUTOTEST_ID, autoTestScope),
                    id: templateEditorId,
                },
                closeButton: createAutoTestAttributes(CLOSE_TEMPLATE_EDITOR_AUTOTEST_ID),
            }}
        >
            <form id={createFormId} onSubmit={handleCreate}>
                <PneTextField
                    size='medium'
                    value={templateName}
                    label={t('react.searchUI.template.name')}
                    onChange={handleChange}
                    error={nameTooLong}
                    helperText={
                        nameTooLong
                            ? t('react.searchUI.template.name.tooLong', {max: TEMPLATE_NAME_MAX_LENGTH})
                            : undefined
                    }
                    slotProps={{htmlInput: {required: true}}}
                    sx={{width: '100%'}}
                    autoFocus
                />
                <Collapse in={showFeedback}>
                    <Alert sx={{mt: '16px'}} severity='error'>
                        {t('react.searchUI.template.name.confirmRewrite')}
                    </Alert>
                </Collapse>
            </form>
        </PneModal>
    )
}

export default SearchUITemplateEditor
