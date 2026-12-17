import {
  Autocomplete,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  List,
  ListItemButton,
  ListItemText,
  Switch,
  TextField,
  Typography,
} from '@mui/material'
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { getRunningProcesses, type RunningProcess } from '@/services/cmds'
import { showNotice } from '@/services/notice-service'
import { importRuleFile } from '@/utils/rule-import-file'
import { buildProcessRule, buildWebsiteRule } from '@/utils/rule-tools'

interface Props {
  proxyPolicyList: string[]
  onAddRules: (rules: string[]) => void
}

const builtinPolicies = ['DIRECT', 'REJECT', 'REJECT-DROP', 'PASS']
const popularBlockedDomains = [
  'google.com',
  'googleapis.com',
  'gstatic.com',
  'googleusercontent.com',
  'youtube.com',
  'ytimg.com',
  'facebook.com',
  'fbcdn.net',
  'instagram.com',
  'cdninstagram.com',
  'x.com',
  'twitter.com',
  'twimg.com',
  'whatsapp.com',
  'whatsapp.net',
  'telegram.org',
  't.me',
  'telegram.me',
  'wikipedia.org',
  'reddit.com',
  'redd.it',
]

const processKey = (process: RunningProcess) =>
  `${process.name}\u0000${process.path ?? ''}`

interface ImportPreview {
  fileName: string
  rules: string[]
  errors: string[]
  totalRows: number
  duplicateCount: number
}

export const RuleQuickAdd = ({ proxyPolicyList, onAddRules }: Props) => {
  const { t } = useTranslation()
  const [website, setWebsite] = useState('')
  const [matchSubdomains, setMatchSubdomains] = useState(true)
  const [selectedPolicy, setSelectedPolicy] = useState<string | null>(null)
  const [processDialogOpen, setProcessDialogOpen] = useState(false)
  const [processes, setProcesses] = useState<RunningProcess[]>([])
  const [loadingProcesses, setLoadingProcesses] = useState(false)
  const [processQuery, setProcessQuery] = useState('')
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set())
  const [useProcessPath, setUseProcessPath] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const proxyPolicy =
    selectedPolicy ??
    proxyPolicyList.find((policy) => !builtinPolicies.includes(policy)) ??
    proxyPolicyList[0] ??
    'DIRECT'

  const websitePreview = useMemo(
    () => buildWebsiteRule(website, proxyPolicy, matchSubdomains),
    [website, proxyPolicy, matchSubdomains],
  )

  const filteredProcesses = useMemo(() => {
    const query = processQuery.trim().toLowerCase()
    if (!query) return processes
    return processes.filter(
      (process) =>
        process.name.toLowerCase().includes(query) ||
        (process.path ?? '').toLowerCase().includes(query),
    )
  }, [processes, processQuery])

  const handleAddWebsite = () => {
    if (!websitePreview) {
      showNotice.error(t('rules.modals.editor.quickAdd.invalidWebsite'))
      return
    }
    onAddRules([websitePreview])
    setWebsite('')
  }

  const handleAddPopularPreset = () => {
    const rules = popularBlockedDomains
      .map((domain) => buildWebsiteRule(domain, proxyPolicy, true))
      .filter((rule): rule is string => Boolean(rule))
    onAddRules(rules)
    showNotice.success(
      t('rules.modals.editor.quickAdd.presetSuccess', {
        count: rules.length,
      }),
    )
  }

  const openProcessDialog = async () => {
    setProcessDialogOpen(true)
    setProcessQuery('')
    setSelectedKeys(new Set())
    setUseProcessPath(false)
    setLoadingProcesses(true)
    try {
      setProcesses(await getRunningProcesses())
    } catch (err) {
      showNotice.error(err)
      setProcesses([])
    } finally {
      setLoadingProcesses(false)
    }
  }

  const toggleProcess = (process: RunningProcess) => {
    if (useProcessPath && !process.path) return
    const key = processKey(process)
    setSelectedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }
      return next
    })
  }

  const handlePathModeChange = (checked: boolean) => {
    setUseProcessPath(checked)
    if (checked) {
      setSelectedKeys(
        (prev) =>
          new Set(
            [...prev].filter((key) =>
              processes.some(
                (process) => process.path && processKey(process) === key,
              ),
            ),
          ),
      )
    }
  }

  const handleAddSelected = () => {
    const selected = processes.filter((process) =>
      selectedKeys.has(processKey(process)),
    )
    const rules = selected
      .map((process) =>
        buildProcessRule(
          process.name,
          process.path,
          proxyPolicy,
          useProcessPath,
        ),
      )
      .filter((rule): rule is string => Boolean(rule))

    if (!rules.length) {
      showNotice.error(t('rules.modals.editor.quickAdd.invalidProcess'))
      return
    }
    onAddRules(rules)
    setProcessDialogOpen(false)
  }

  const handleFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setImporting(true)
    try {
      const result = await importRuleFile(file, {
        policy: proxyPolicy,
        matchSubdomains,
      })
      if (!result.rules.length && !result.errors.length) {
        showNotice.error(t('rules.modals.editor.quickAdd.importEmpty'))
        return
      }
      setImportPreview({ fileName: file.name, ...result })
    } catch (err) {
      showNotice.error(
        t('rules.modals.editor.quickAdd.importFileError', {
          message: err instanceof Error ? err.message : String(err),
        }),
      )
    } finally {
      setImporting(false)
    }
  }

  const handleConfirmImport = () => {
    if (!importPreview?.rules.length) return
    onAddRules(importPreview.rules)
    showNotice.success(
      t('rules.modals.editor.quickAdd.importSuccess', {
        count: importPreview.rules.length,
      }),
    )
    setImportPreview(null)
  }

  return (
    <Box
      sx={{
        width: '50%',
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        p: 1,
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
      }}
    >
      <Typography variant="subtitle2">
        {t('rules.modals.editor.quickAdd.title')}
      </Typography>
      <TextField
        size="small"
        label={t('rules.modals.editor.quickAdd.websiteLabel')}
        placeholder={t('rules.modals.editor.quickAdd.websitePlaceholder')}
        value={website}
        onChange={(event) => setWebsite(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') handleAddWebsite()
        }}
      />
      <FormControlLabel
        control={
          <Switch
            size="small"
            checked={matchSubdomains}
            onChange={(event) => setMatchSubdomains(event.target.checked)}
          />
        }
        label={t('rules.modals.editor.quickAdd.subdomains')}
      />
      <Autocomplete
        size="small"
        options={proxyPolicyList}
        value={proxyPolicy}
        onChange={(_, value) => {
          if (!value) return
          setSelectedPolicy(value)
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            label={t('rules.modals.editor.form.labels.proxyPolicy')}
          />
        )}
      />
      {websitePreview && (
        <Typography
          variant="caption"
          sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}
        >
          {t('rules.modals.editor.quickAdd.preview')}: {websitePreview}
        </Typography>
      )}
      <Button size="small" variant="outlined" onClick={handleAddWebsite}>
        {t('rules.modals.editor.quickAdd.addWebsite')}
      </Button>
      <Button
        size="small"
        variant="outlined"
        onClick={handleAddPopularPreset}
      >
        {t('rules.modals.editor.quickAdd.addPopularPreset')}
      </Button>
      <Button size="small" variant="outlined" onClick={openProcessDialog}>
        {t('rules.modals.editor.quickAdd.addProcess')}
      </Button>
      <Button
        size="small"
        variant="outlined"
        disabled={importing}
        onClick={() => fileInputRef.current?.click()}
      >
        {importing
          ? t('rules.modals.editor.quickAdd.importParsing')
          : t('rules.modals.editor.quickAdd.importButton')}
      </Button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.tsv,.txt,.xlsx"
        style={{ display: 'none' }}
        onChange={handleFileSelected}
      />
      <Typography variant="caption" color="text.secondary">
        {t('rules.modals.editor.quickAdd.importHint')}
      </Typography>

      <Dialog
        open={processDialogOpen}
        onClose={() => setProcessDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          {t('rules.modals.editor.quickAdd.processDialogTitle')}
        </DialogTitle>
        <DialogContent
          sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}
        >
          <TextField
            size="small"
            label={t('rules.modals.editor.quickAdd.processSearch')}
            value={processQuery}
            onChange={(event) => setProcessQuery(event.target.value)}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={useProcessPath}
                onChange={(event) => handlePathModeChange(event.target.checked)}
              />
            }
            label={t('rules.modals.editor.quickAdd.processPath')}
          />
          {loadingProcesses ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
              <CircularProgress size={24} />
            </Box>
          ) : filteredProcesses.length ? (
            <List sx={{ maxHeight: 360, overflow: 'auto' }}>
              {filteredProcesses.map((process) => {
                const key = processKey(process)
                const disabled = useProcessPath && !process.path
                return (
                  <ListItemButton
                    key={key}
                    dense
                    disabled={disabled}
                    onClick={() => toggleProcess(process)}
                  >
                    <Checkbox
                      size="small"
                      edge="start"
                      checked={selectedKeys.has(key)}
                      disabled={disabled}
                      onChange={() => toggleProcess(process)}
                      onClick={(event) => event.stopPropagation()}
                    />
                    <ListItemText
                      primary={process.name}
                      secondary={process.path ?? '-'}
                    />
                  </ListItemButton>
                )
              })}
            </List>
          ) : (
            <Typography color="text.secondary" sx={{ p: 2 }}>
              {t('rules.modals.editor.quickAdd.noProcesses')}
            </Typography>
          )}
          <Typography variant="caption" color="text.secondary">
            {t('rules.modals.editor.quickAdd.selectedCount', {
              count: selectedKeys.size,
            })}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setProcessDialogOpen(false)}>
            {t('shared.actions.cancel')}
          </Button>
          <Button variant="contained" onClick={handleAddSelected}>
            {t('rules.modals.editor.quickAdd.addSelected')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(importPreview)}
        onClose={() => setImportPreview(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          {t('rules.modals.editor.quickAdd.importTitle')}
        </DialogTitle>
        <DialogContent
          sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}
        >
          {importPreview && (
            <>
              <Typography variant="body2">
                {t('rules.modals.editor.quickAdd.importSummary', {
                  file: importPreview.fileName,
                  count: importPreview.rules.length,
                })}
              </Typography>
              {importPreview.duplicateCount > 0 && (
                <Typography variant="caption" color="text.secondary">
                  {t('rules.modals.editor.quickAdd.importDuplicates', {
                    count: importPreview.duplicateCount,
                  })}
                </Typography>
              )}
              {importPreview.errors.length > 0 && (
                <Box>
                  <Typography variant="body2" color="error">
                    {t('rules.modals.editor.quickAdd.importErrors', {
                      count: importPreview.errors.length,
                    })}
                  </Typography>
                  <Box
                    component="ul"
                    sx={{
                      m: 0,
                      pl: 2,
                      maxHeight: 130,
                      overflow: 'auto',
                    }}
                  >
                    {importPreview.errors.slice(0, 20).map((error) => (
                      <li key={error}>
                        <Typography variant="caption" color="error">
                          {error}
                        </Typography>
                      </li>
                    ))}
                  </Box>
                </Box>
              )}
              {importPreview.rules.length > 0 && (
                <>
                  <Typography variant="caption" color="text.secondary">
                    {t('rules.modals.editor.quickAdd.importPreviewLabel', {
                      count: Math.min(100, importPreview.rules.length),
                    })}
                  </Typography>
                  <Box
                    sx={{
                      p: 1,
                      maxHeight: 280,
                      overflow: 'auto',
                      borderRadius: 1,
                      bgcolor: 'action.hover',
                      fontFamily: 'monospace',
                      fontSize: 12,
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-all',
                    }}
                  >
                    {importPreview.rules.slice(0, 100).join('\n')}
                    {importPreview.rules.length > 100 ? '\n...' : ''}
                  </Box>
                </>
              )}
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setImportPreview(null)}>
            {t('shared.actions.cancel')}
          </Button>
          <Button
            variant="contained"
            disabled={!importPreview?.rules.length}
            onClick={handleConfirmImport}
          >
            {t('rules.modals.editor.quickAdd.importConfirm', {
              count: importPreview?.rules.length ?? 0,
            })}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
