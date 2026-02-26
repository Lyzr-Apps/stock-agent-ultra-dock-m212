'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { listSchedules, getScheduleLogs, pauseSchedule, resumeSchedule, cronToHuman, updateScheduleMessage } from '@/lib/scheduler'
import type { Schedule, ExecutionLog } from '@/lib/scheduler'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { FiSettings, FiPlay, FiPause, FiPlus, FiX, FiMail, FiClock, FiTrendingUp, FiActivity, FiBarChart2, FiCalendar, FiChevronDown, FiChevronUp, FiRefreshCw, FiCheckCircle, FiAlertCircle, FiLoader, FiDollarSign, FiTarget, FiGlobe, FiFileText, FiSend, FiInfo, FiTrash2 } from 'react-icons/fi'
import { BiLineChart } from 'react-icons/bi'
import { RiStockLine } from 'react-icons/ri'

// ============================================================================
// CONSTANTS
// ============================================================================

const MANAGER_AGENT_ID = '69a085726e827eaf7ecbd05c'
const PRICE_AGENT_ID = '69a08547bdc02ec5a3fc1ece'
const FUNDAMENTALS_AGENT_ID = '69a085483d02513103740081'
const MARKET_CONTEXT_AGENT_ID = '69a085483d02513103740083'
const INITIAL_SCHEDULE_ID = '69a0857825d4d77f732e6f90'

const AGENTS = [
  { id: MANAGER_AGENT_ID, name: 'Stock Analysis Manager', purpose: 'Coordinates sub-agents, compiles reports, sends via email' },
  { id: PRICE_AGENT_ID, name: 'Price Movement Agent', purpose: 'Researches prices, volumes, and technical signals' },
  { id: FUNDAMENTALS_AGENT_ID, name: 'Fundamentals Agent', purpose: 'Researches earnings, P/E, revenue, analyst ratings' },
  { id: MARKET_CONTEXT_AGENT_ID, name: 'Market Context Agent', purpose: 'Broad market indices, sectors, macro indicators' },
]

// ============================================================================
// TYPES
// ============================================================================

interface StockAnalyzed {
  ticker: string
  price_summary: string
  fundamentals_summary: string
  outlook: string
}

interface ActionItem {
  item: string
  priority: string
}

interface ManagerResult {
  report_title: string
  report_date: string
  executive_summary: string
  stocks_analyzed: StockAnalyzed[]
  market_context_summary: string
  action_items: ActionItem[]
  email_status: string
  email_recipient: string
}

interface SavedReport {
  id: string
  date: string
  title: string
  data: ManagerResult
}

// ============================================================================
// SAMPLE DATA
// ============================================================================

const SAMPLE_MANAGER: ManagerResult = {
  report_title: 'Daily Stock Analysis Report - Feb 26, 2026',
  report_date: '2026-02-26',
  executive_summary: 'Markets showed mixed signals today with tech stocks leading gains while energy lagged. The S&P 500 rose 0.3% as investor sentiment improved on better-than-expected economic data. **Key highlight:** AAPL reached a new 52-week high following strong iPhone sales data from Asia. MSFT continues consolidation near resistance at $425. TSLA showed elevated volatility ahead of its earnings report next week.',
  stocks_analyzed: [
    {
      ticker: 'AAPL',
      price_summary: 'Current: $198.45 | Daily: +1.2% | Weekly: +3.1% | RSI: 62 (Neutral-Bullish) | Above 50-day MA ($192.30) and 200-day MA ($185.60)',
      fundamentals_summary: 'EPS: $6.42 (Beat est. $6.35) | P/E: 30.9x trailing, 28.2x forward | Revenue Growth: +8.2% YoY | Profit Margin: 26.3% | Analyst Consensus: Buy with PT $215',
      outlook: 'Bullish near-term momentum supported by strong fundamentals and favorable technical setup. Watch for resistance at $200 psychological level.'
    },
    {
      ticker: 'MSFT',
      price_summary: 'Current: $420.80 | Daily: +0.5% | Weekly: +1.8% | RSI: 55 (Neutral) | Testing 50-day MA ($418.50), above 200-day MA ($395.20)',
      fundamentals_summary: 'EPS: $2.93 (Beat est. $2.82) | P/E: 35.4x trailing, 31.1x forward | Revenue Growth: +15.8% YoY | Profit Margin: 36.5% | Analyst Consensus: Strong Buy with PT $480',
      outlook: 'Cloud growth remains the key catalyst. Consolidating in $415-$430 range, breakout above $430 could signal next leg higher.'
    },
    {
      ticker: 'TSLA',
      price_summary: 'Current: $245.30 | Daily: -0.8% | Weekly: +5.2% | RSI: 68 (Approaching Overbought) | Above both 50-day MA ($232.10) and 200-day MA ($218.90)',
      fundamentals_summary: 'EPS: $0.85 (Missed est. $0.92) | P/E: 72.1x trailing, 55.3x forward | Revenue Growth: +12.4% YoY | Profit Margin: 8.2% | Analyst Consensus: Hold with PT $260',
      outlook: 'Elevated volatility expected ahead of Q4 earnings. Watch for support at $235 and resistance at $260. Autonomous driving developments remain key wildcard.'
    }
  ],
  market_context_summary: '**S&P 500:** +0.3% to 5,245 | **NASDAQ:** +0.6% to 16,890 | **Dow Jones:** +0.1% to 39,450 | **Market Sentiment:** Cautiously optimistic with improving breadth. 10-Year Treasury Yield at 4.15%, inflation cooling to 2.8% YoY. Fed maintaining data-dependent stance with markets pricing in one rate cut by mid-2026. Technology and Healthcare sectors outperforming while Energy and Utilities lag.',
  action_items: [
    { item: 'Review AAPL position as it approaches $200 resistance level', priority: 'High' },
    { item: 'Monitor TSLA earnings report next Tuesday for potential swing trade', priority: 'High' },
    { item: 'Consider adding to MSFT on any pullback to $415 support', priority: 'Medium' },
    { item: 'Watch Fed minutes release on Wednesday for rate guidance', priority: 'Medium' },
    { item: 'Rebalance portfolio allocation given sector rotation trends', priority: 'Low' }
  ],
  email_status: 'Sent successfully',
  email_recipient: 'investor@example.com'
}

// ============================================================================
// MARKDOWN RENDERER
// ============================================================================

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ============================================================================
// ERROR BOUNDARY
// ============================================================================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================================
// COLLAPSIBLE SECTION
// ============================================================================

function CollapsibleSection({ title, icon, children, defaultOpen = false }: {
  title: string
  icon: React.ReactNode
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border border-border/50 rounded-lg overflow-hidden bg-card/50">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-4 py-3 hover:bg-secondary/50 transition-colors">
        <div className="flex items-center gap-2">
          {icon}
          <span className="font-semibold text-sm tracking-wide">{title}</span>
        </div>
        {open ? <FiChevronUp className="w-4 h-4 text-muted-foreground" /> : <FiChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>
      {open && (
        <div className="px-4 pb-4 pt-1">
          {children}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// PRIORITY BADGE
// ============================================================================

function PriorityBadge({ priority }: { priority: string }) {
  const p = (priority ?? '').toLowerCase()
  if (p === 'high') return <Badge className="bg-red-600/15 text-red-700 border-red-300 text-xs">High</Badge>
  if (p === 'medium') return <Badge className="bg-amber-500/15 text-amber-700 border-amber-300 text-xs">Medium</Badge>
  return <Badge className="bg-green-600/15 text-green-700 border-green-300 text-xs">Low</Badge>
}

// ============================================================================
// STOCK CARD (REPORT)
// ============================================================================

function StockReportCard({ stock }: { stock: StockAnalyzed }) {
  return (
    <Card className="shadow-sm border-border/40">
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex items-center gap-2">
          <Badge className="bg-primary/10 text-primary border-primary/30 font-bold text-sm px-3">{stock?.ticker ?? 'N/A'}</Badge>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 space-y-3">
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <FiDollarSign className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Price & Technicals</span>
          </div>
          <div className="text-sm leading-relaxed">{renderMarkdown(stock?.price_summary ?? '')}</div>
        </div>
        <Separator className="bg-border/30" />
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <FiBarChart2 className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Fundamentals</span>
          </div>
          <div className="text-sm leading-relaxed">{renderMarkdown(stock?.fundamentals_summary ?? '')}</div>
        </div>
        <Separator className="bg-border/30" />
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <FiTarget className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Outlook</span>
          </div>
          <div className="text-sm leading-relaxed">{renderMarkdown(stock?.outlook ?? '')}</div>
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================================
// MAIN PAGE
// ============================================================================

export default function Page() {
  // ----- Tab State -----
  const [activeTab, setActiveTab] = useState<'dashboard' | 'settings'>('dashboard')

  // ----- Sample Data Toggle -----
  const [showSample, setShowSample] = useState(false)

  // ----- Watchlist -----
  const [watchlist, setWatchlist] = useState<string[]>(['AAPL', 'MSFT', 'TSLA'])
  const [newTicker, setNewTicker] = useState('')

  // ----- Recipient Email -----
  const [recipientEmail, setRecipientEmail] = useState('')
  const [emailSaved, setEmailSaved] = useState(false)
  const [emailSaving, setEmailSaving] = useState(false)
  const [emailSaveMsg, setEmailSaveMsg] = useState('')

  // ----- Report State -----
  const [currentReport, setCurrentReport] = useState<ManagerResult | null>(null)
  const [savedReports, setSavedReports] = useState<SavedReport[]>([])
  const [selectedReportId, setSelectedReportId] = useState<string>('')

  // ----- Loading / Error -----
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState('')

  // ----- Schedule State -----
  const [scheduleId, setScheduleId] = useState(INITIAL_SCHEDULE_ID)
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleLogs, setScheduleLogs] = useState<ExecutionLog[]>([])
  const [scheduleError, setScheduleError] = useState('')
  const [scheduleToggling, setScheduleToggling] = useState(false)

  // ----- LocalStorage Persistence -----
  useEffect(() => {
    try {
      const stored = localStorage.getItem('stockpulse_watchlist')
      if (stored) setWatchlist(JSON.parse(stored))
      const storedEmail = localStorage.getItem('stockpulse_email')
      if (storedEmail) {
        setRecipientEmail(storedEmail)
        setEmailSaved(true)
      }
      const storedReports = localStorage.getItem('stockpulse_reports')
      if (storedReports) setSavedReports(JSON.parse(storedReports))
      const storedScheduleId = localStorage.getItem('stockpulse_schedule_id')
      if (storedScheduleId) setScheduleId(storedScheduleId)
    } catch { /* ignore parse errors */ }
  }, [])

  useEffect(() => {
    try { localStorage.setItem('stockpulse_watchlist', JSON.stringify(watchlist)) } catch {}
  }, [watchlist])

  useEffect(() => {
    try {
      if (recipientEmail && emailSaved) localStorage.setItem('stockpulse_email', recipientEmail)
    } catch {}
  }, [recipientEmail, emailSaved])

  useEffect(() => {
    try { localStorage.setItem('stockpulse_reports', JSON.stringify(savedReports)) } catch {}
  }, [savedReports])

  useEffect(() => {
    try { localStorage.setItem('stockpulse_schedule_id', scheduleId) } catch {}
  }, [scheduleId])

  // ----- Load Schedule -----
  const loadSchedules = useCallback(async () => {
    setScheduleLoading(true)
    setScheduleError('')
    try {
      const res = await listSchedules()
      if (res.success && Array.isArray(res.schedules)) {
        const found = res.schedules.find(s => s.id === scheduleId)
        if (found) {
          setSchedule(found)
        } else if (res.schedules.length > 0) {
          setSchedule(res.schedules[0])
          setScheduleId(res.schedules[0].id)
        }
      } else {
        setScheduleError(res.error ?? 'Failed to load schedule')
      }
    } catch (e) {
      setScheduleError('Failed to load schedule')
    }
    setScheduleLoading(false)
  }, [scheduleId])

  const loadScheduleLogs = useCallback(async () => {
    if (!scheduleId) return
    try {
      const res = await getScheduleLogs(scheduleId, { limit: 10 })
      if (res.success && Array.isArray(res.executions)) {
        setScheduleLogs(res.executions)
      }
    } catch { /* ignore */ }
  }, [scheduleId])

  useEffect(() => {
    loadSchedules()
    loadScheduleLogs()
  }, [loadSchedules, loadScheduleLogs])

  // ----- Add Ticker -----
  const addTicker = () => {
    const ticker = newTicker.trim().toUpperCase()
    if (ticker && !watchlist.includes(ticker)) {
      setWatchlist(prev => [...prev, ticker])
    }
    setNewTicker('')
  }

  const removeTicker = (ticker: string) => {
    setWatchlist(prev => prev.filter(t => t !== ticker))
  }

  // ----- Save Email & Sync to Schedule -----
  const handleSaveEmail = async () => {
    if (!recipientEmail.trim()) return
    setEmailSaving(true)
    setEmailSaveMsg('')
    try {
      const msg = `Analyze these stocks: ${watchlist.join(', ')}. Send the report to ${recipientEmail.trim()}`
      const result = await updateScheduleMessage(scheduleId, msg)
      if (result.success && result.newScheduleId) {
        setScheduleId(result.newScheduleId)
        setEmailSaved(true)
        setEmailSaveMsg('Email saved and schedule updated successfully.')
        await loadSchedules()
      } else if (result.success) {
        setEmailSaved(true)
        setEmailSaveMsg('Email saved successfully.')
        await loadSchedules()
      } else {
        setEmailSaveMsg(result.error ?? 'Failed to update schedule message.')
      }
    } catch {
      setEmailSaveMsg('Failed to save email settings.')
    }
    setEmailSaving(false)
  }

  // ----- Toggle Schedule -----
  const handleToggleSchedule = async () => {
    if (!scheduleId || !emailSaved) return
    setScheduleToggling(true)
    setScheduleError('')
    try {
      if (schedule?.is_active) {
        await pauseSchedule(scheduleId)
      } else {
        await resumeSchedule(scheduleId)
      }
      await loadSchedules()
    } catch {
      setScheduleError('Failed to toggle schedule.')
    }
    setScheduleToggling(false)
  }

  // ----- Run Analysis -----
  const handleRunAnalysis = async () => {
    if (watchlist.length === 0) {
      setErrorMsg('Add at least one stock ticker to your watchlist.')
      return
    }
    if (!recipientEmail.trim()) {
      setErrorMsg('Please enter a recipient email in Settings before running analysis.')
      return
    }
    setLoading(true)
    setErrorMsg('')
    setStatusMsg('Running analysis...')
    setActiveAgentId(MANAGER_AGENT_ID)

    try {
      const message = `Analyze these stocks: ${watchlist.join(', ')}. Send the report to ${recipientEmail.trim()}`
      const apiResult = await callAIAgent(message, MANAGER_AGENT_ID)
      setActiveAgentId(null)

      if (apiResult.success) {
        const managerData = apiResult?.response?.result as ManagerResult | undefined
        if (managerData) {
          setCurrentReport(managerData)
          const reportEntry: SavedReport = {
            id: `report_${Date.now()}`,
            date: managerData?.report_date ?? new Date().toISOString().split('T')[0],
            title: managerData?.report_title ?? 'Stock Analysis Report',
            data: managerData,
          }
          setSavedReports(prev => [reportEntry, ...prev].slice(0, 20))
          setSelectedReportId(reportEntry.id)
          setStatusMsg(managerData?.email_status ? `Email: ${managerData.email_status}` : 'Analysis complete.')
        } else {
          setStatusMsg('Analysis complete but no structured data returned.')
        }
      } else {
        setErrorMsg(apiResult?.error ?? 'Analysis failed. Please try again.')
        setStatusMsg('')
      }
    } catch (e) {
      setErrorMsg('Network error during analysis. Please try again.')
      setStatusMsg('')
    }
    setLoading(false)
  }

  // ----- Determine displayed report -----
  const displayedReport: ManagerResult | null = showSample
    ? SAMPLE_MANAGER
    : (selectedReportId && savedReports.find(r => r.id === selectedReportId)?.data)
      ? (savedReports.find(r => r.id === selectedReportId)?.data ?? null)
      : currentReport

  const displayedWatchlist = showSample ? ['AAPL', 'MSFT', 'TSLA'] : watchlist

  // ========================================================================
  // RENDER
  // ========================================================================

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground">
        {/* ===== HEADER ===== */}
        <header className="sticky top-0 z-50 border-b border-border/40 bg-background/95 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center">
                <RiStockLine className="w-5 h-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">StockPulse</h1>
                <p className="text-xs text-muted-foreground">Daily Stock Intelligence</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              {/* Sample Data Toggle */}
              <div className="flex items-center gap-2">
                <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground">Sample Data</Label>
                <Switch id="sample-toggle" checked={showSample} onCheckedChange={setShowSample} />
              </div>
              {/* Settings Tab */}
              <Button variant={activeTab === 'settings' ? 'default' : 'outline'} size="sm" onClick={() => setActiveTab(activeTab === 'settings' ? 'dashboard' : 'settings')} className="gap-1.5">
                <FiSettings className="w-4 h-4" />
                <span className="hidden sm:inline">Settings</span>
              </Button>
            </div>
          </div>
        </header>

        {/* ===== CONTENT ===== */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          {activeTab === 'dashboard' ? (
            /* ======================================================
               DASHBOARD TAB
               ====================================================== */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* LEFT COLUMN - Report Panel (65%) */}
              <div className="lg:col-span-8 space-y-4">
                {/* Run Analysis Bar */}
                <Card className="shadow-sm">
                  <CardContent className="py-3 px-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      {statusMsg && (
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <FiCheckCircle className="w-3.5 h-3.5 text-green-600 flex-shrink-0" />
                          <span className="truncate">{statusMsg}</span>
                        </div>
                      )}
                      {errorMsg && (
                        <div className="flex items-center gap-1.5 text-xs text-destructive">
                          <FiAlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                          <span>{errorMsg}</span>
                        </div>
                      )}
                      {!statusMsg && !errorMsg && (
                        <span className="text-xs text-muted-foreground">Ready to analyze your watchlist</span>
                      )}
                    </div>
                    <Button onClick={handleRunAnalysis} disabled={loading || watchlist.length === 0} className="gap-2 flex-shrink-0">
                      {loading ? (
                        <><FiLoader className="w-4 h-4 animate-spin" /> Analyzing...</>
                      ) : (
                        <><FiPlay className="w-4 h-4" /> Run Analysis Now</>
                      )}
                    </Button>
                  </CardContent>
                </Card>

                {/* Report Content */}
                {displayedReport ? (
                  <div className="space-y-4">
                    {/* Report Header */}
                    <Card className="shadow-sm">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <CardTitle className="text-lg font-bold">{displayedReport?.report_title ?? 'Stock Analysis Report'}</CardTitle>
                            <CardDescription className="flex items-center gap-1.5 mt-1">
                              <FiCalendar className="w-3.5 h-3.5" />
                              {displayedReport?.report_date ?? 'N/A'}
                            </CardDescription>
                          </div>
                          {displayedReport?.email_status && (
                            <Badge className={displayedReport.email_status.toLowerCase().includes('sent') ? 'bg-green-600/15 text-green-700 border-green-300' : 'bg-amber-500/15 text-amber-700 border-amber-300'}>
                              <FiMail className="w-3 h-3 mr-1" />
                              {displayedReport.email_status}
                            </Badge>
                          )}
                        </div>
                        {displayedReport?.email_recipient && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Sent to: {displayedReport.email_recipient}
                          </p>
                        )}
                      </CardHeader>
                    </Card>

                    {/* Executive Summary */}
                    <CollapsibleSection title="Executive Summary" icon={<FiFileText className="w-4 h-4 text-primary" />} defaultOpen={true}>
                      <div className="text-sm leading-relaxed text-foreground/90">
                        {renderMarkdown(displayedReport?.executive_summary ?? '')}
                      </div>
                    </CollapsibleSection>

                    {/* Stocks Analyzed */}
                    <CollapsibleSection title="Stock Analysis" icon={<BiLineChart className="w-4 h-4 text-primary" />} defaultOpen={true}>
                      <div className="space-y-3">
                        {Array.isArray(displayedReport?.stocks_analyzed) && displayedReport.stocks_analyzed.map((stock, i) => (
                          <StockReportCard key={`${stock?.ticker ?? i}-${i}`} stock={stock} />
                        ))}
                        {(!Array.isArray(displayedReport?.stocks_analyzed) || displayedReport.stocks_analyzed.length === 0) && (
                          <p className="text-sm text-muted-foreground">No stock analysis data available.</p>
                        )}
                      </div>
                    </CollapsibleSection>

                    {/* Market Context */}
                    <CollapsibleSection title="Market Context" icon={<FiGlobe className="w-4 h-4 text-primary" />} defaultOpen={false}>
                      <div className="text-sm leading-relaxed text-foreground/90">
                        {renderMarkdown(displayedReport?.market_context_summary ?? '')}
                      </div>
                    </CollapsibleSection>

                    {/* Action Items */}
                    <CollapsibleSection title="Action Items" icon={<FiTarget className="w-4 h-4 text-primary" />} defaultOpen={true}>
                      <div className="space-y-2">
                        {Array.isArray(displayedReport?.action_items) && displayedReport.action_items.map((item, i) => (
                          <div key={i} className="flex items-start gap-3 p-2.5 rounded-md bg-secondary/30">
                            <PriorityBadge priority={item?.priority ?? 'low'} />
                            <span className="text-sm flex-1">{item?.item ?? ''}</span>
                          </div>
                        ))}
                        {(!Array.isArray(displayedReport?.action_items) || displayedReport.action_items.length === 0) && (
                          <p className="text-sm text-muted-foreground">No action items available.</p>
                        )}
                      </div>
                    </CollapsibleSection>
                  </div>
                ) : (
                  /* Empty State */
                  <Card className="shadow-sm">
                    <CardContent className="py-16 flex flex-col items-center justify-center text-center">
                      <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mb-4">
                        <FiBarChart2 className="w-8 h-8 text-muted-foreground" />
                      </div>
                      <h3 className="text-lg font-semibold mb-2">No Report Yet</h3>
                      <p className="text-sm text-muted-foreground max-w-sm mb-4">
                        Click "Run Analysis Now" to generate a comprehensive stock analysis report for your watchlist. Make sure to configure your recipient email in Settings first.
                      </p>
                      <Button variant="outline" size="sm" onClick={() => setActiveTab('settings')} className="gap-1.5">
                        <FiSettings className="w-4 h-4" /> Go to Settings
                      </Button>
                    </CardContent>
                  </Card>
                )}

                {/* Report History */}
                {(savedReports.length > 0 || showSample) && (
                  <Card className="shadow-sm">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        <FiClock className="w-4 h-4 text-muted-foreground" />
                        Report History
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pb-3">
                      {showSample && savedReports.length === 0 ? (
                        <div className="space-y-1">
                          <button onClick={() => { setCurrentReport(SAMPLE_MANAGER); setSelectedReportId('') }} className="w-full text-left flex items-center justify-between p-2 rounded-md hover:bg-secondary/50 transition-colors">
                            <span className="text-sm">Daily Stock Analysis Report - Feb 26, 2026</span>
                            <Badge variant="outline" className="text-xs">Sample</Badge>
                          </button>
                        </div>
                      ) : (
                        <ScrollArea className="max-h-40">
                          <div className="space-y-1">
                            {savedReports.map((report) => (
                              <button key={report.id} onClick={() => { setSelectedReportId(report.id); setCurrentReport(report.data) }} className={`w-full text-left flex items-center justify-between p-2 rounded-md hover:bg-secondary/50 transition-colors ${selectedReportId === report.id ? 'bg-secondary/70' : ''}`}>
                                <span className="text-sm truncate flex-1 mr-2">{report?.title ?? 'Report'}</span>
                                <span className="text-xs text-muted-foreground flex-shrink-0">{report?.date ?? ''}</span>
                              </button>
                            ))}
                          </div>
                        </ScrollArea>
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* Schedule Management */}
                <Card className="shadow-sm">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <FiCalendar className="w-4 h-4 text-muted-foreground" />
                      Schedule Management
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {scheduleLoading ? (
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-4 w-1/2" />
                      </div>
                    ) : schedule ? (
                      <>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <Badge className={schedule.is_active ? 'bg-green-600/15 text-green-700 border-green-300' : 'bg-muted text-muted-foreground border-border'}>
                                {schedule.is_active ? 'Active' : 'Paused'}
                              </Badge>
                              <span className="text-sm text-muted-foreground">
                                {schedule?.cron_expression ? cronToHuman(schedule.cron_expression) : 'No schedule'}
                              </span>
                            </div>
                            {schedule?.timezone && (
                              <p className="text-xs text-muted-foreground">Timezone: {schedule.timezone}</p>
                            )}
                            {schedule?.next_run_time && (
                              <p className="text-xs text-muted-foreground">Next run: {new Date(schedule.next_run_time).toLocaleString()}</p>
                            )}
                            {schedule?.last_run_at && (
                              <p className="text-xs text-muted-foreground">Last run: {new Date(schedule.last_run_at).toLocaleString()} {schedule?.last_run_success === true ? '(Success)' : schedule?.last_run_success === false ? '(Failed)' : ''}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <Button variant="outline" size="sm" onClick={handleToggleSchedule} disabled={scheduleToggling || !emailSaved} className="gap-1.5" title={!emailSaved ? 'Save recipient email in Settings first' : ''}>
                              {scheduleToggling ? (
                                <FiLoader className="w-3.5 h-3.5 animate-spin" />
                              ) : schedule.is_active ? (
                                <FiPause className="w-3.5 h-3.5" />
                              ) : (
                                <FiPlay className="w-3.5 h-3.5" />
                              )}
                              {schedule.is_active ? 'Pause' : 'Activate'}
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => { loadSchedules(); loadScheduleLogs() }} className="gap-1.5">
                              <FiRefreshCw className="w-3.5 h-3.5" /> Refresh
                            </Button>
                          </div>
                        </div>
                        {!emailSaved && (
                          <div className="flex items-center gap-2 p-2 rounded-md bg-amber-500/10 border border-amber-300/40">
                            <FiAlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                            <p className="text-xs text-amber-700">Save a recipient email in Settings before activating the schedule.</p>
                          </div>
                        )}
                        {scheduleError && (
                          <div className="flex items-center gap-2 text-xs text-destructive">
                            <FiAlertCircle className="w-3.5 h-3.5" />
                            {scheduleError}
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">No schedule found. Configure one in Settings.</p>
                    )}

                    {/* Execution Logs */}
                    {Array.isArray(scheduleLogs) && scheduleLogs.length > 0 && (
                      <div className="mt-3">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Recent Executions</h4>
                        <ScrollArea className="max-h-32">
                          <div className="space-y-1">
                            {scheduleLogs.map((log) => (
                              <div key={log?.id ?? Math.random()} className="flex items-center justify-between text-xs p-1.5 rounded bg-secondary/20">
                                <div className="flex items-center gap-1.5">
                                  {log?.success ? (
                                    <FiCheckCircle className="w-3 h-3 text-green-600" />
                                  ) : (
                                    <FiAlertCircle className="w-3 h-3 text-destructive" />
                                  )}
                                  <span className="text-muted-foreground">
                                    {log?.executed_at ? new Date(log.executed_at).toLocaleString() : 'N/A'}
                                  </span>
                                </div>
                                <span className={log?.success ? 'text-green-700' : 'text-destructive'}>
                                  {log?.success ? 'Success' : 'Failed'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </ScrollArea>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* RIGHT COLUMN - Watchlist Panel (35%) */}
              <div className="lg:col-span-4 space-y-4">
                {/* Watchlist */}
                <Card className="shadow-sm">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <FiActivity className="w-4 h-4 text-muted-foreground" />
                      Watchlist
                    </CardTitle>
                    <CardDescription className="text-xs">Track stocks for daily analysis</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {/* Add Ticker */}
                    <div className="flex gap-2">
                      <Input placeholder="e.g. GOOGL" value={showSample ? '' : newTicker} onChange={(e) => setNewTicker(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addTicker() }} className="text-sm" disabled={showSample} />
                      <Button size="sm" onClick={addTicker} disabled={showSample || !newTicker.trim()} className="flex-shrink-0">
                        <FiPlus className="w-4 h-4" />
                      </Button>
                    </div>

                    {/* Ticker List */}
                    <ScrollArea className="max-h-64">
                      <div className="space-y-1.5">
                        {displayedWatchlist.length === 0 ? (
                          <p className="text-sm text-muted-foreground text-center py-4">No tickers added yet. Add your first stock above.</p>
                        ) : (
                          displayedWatchlist.map((ticker) => (
                            <div key={ticker} className="flex items-center justify-between p-2.5 rounded-md bg-secondary/30 hover:bg-secondary/50 transition-colors group">
                              <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center">
                                  <FiTrendingUp className="w-4 h-4 text-primary" />
                                </div>
                                <span className="font-semibold text-sm tracking-wide">{ticker}</span>
                              </div>
                              {!showSample && (
                                <Button variant="ghost" size="sm" onClick={() => removeTicker(ticker)} className="opacity-0 group-hover:opacity-100 transition-opacity h-7 w-7 p-0">
                                  <FiX className="w-3.5 h-3.5 text-muted-foreground" />
                                </Button>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </ScrollArea>

                    <Separator className="bg-border/30" />
                    <p className="text-xs text-muted-foreground">{displayedWatchlist.length} ticker{displayedWatchlist.length !== 1 ? 's' : ''} tracked</p>
                  </CardContent>
                </Card>

                {/* Quick Email Status */}
                <Card className="shadow-sm">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <FiMail className="w-4 h-4 text-muted-foreground" />
                      Delivery Settings
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {emailSaved || showSample ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <FiCheckCircle className="w-4 h-4 text-green-600" />
                          <span className="text-sm">{showSample ? 'investor@example.com' : recipientEmail}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">Reports will be delivered to this email address.</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <FiAlertCircle className="w-4 h-4 text-amber-500" />
                          <span className="text-sm text-muted-foreground">No email configured</span>
                        </div>
                        <Button variant="outline" size="sm" onClick={() => setActiveTab('settings')} className="gap-1.5 w-full">
                          <FiSettings className="w-3.5 h-3.5" /> Configure in Settings
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Agent Status */}
                <Card className="shadow-sm">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <FiInfo className="w-4 h-4 text-muted-foreground" />
                      Agent Status
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {AGENTS.map((agent) => (
                        <div key={agent.id} className="flex items-center gap-2 text-xs">
                          <div className={`w-2 h-2 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
                          <div className="min-w-0">
                            <span className="font-medium block truncate">{agent.name}</span>
                            <span className="text-muted-foreground block truncate">{agent.purpose}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : (
            /* ======================================================
               SETTINGS TAB
               ====================================================== */
            <div className="max-w-2xl mx-auto space-y-6">
              <div>
                <h2 className="text-2xl font-bold mb-1">Settings</h2>
                <p className="text-sm text-muted-foreground">Configure your StockPulse daily intelligence delivery.</p>
              </div>

              {/* Recipient Email */}
              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FiMail className="w-4 h-4 text-primary" />
                    Recipient Email
                  </CardTitle>
                  <CardDescription>Reports will be emailed to this address each day.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <Input id="email-input" type="email" placeholder="investor@example.com" value={recipientEmail} onChange={(e) => { setRecipientEmail(e.target.value); setEmailSaved(false); setEmailSaveMsg('') }} className="text-sm" />
                    </div>
                    <Button onClick={handleSaveEmail} disabled={emailSaving || !recipientEmail.trim()} className="gap-1.5">
                      {emailSaving ? (
                        <><FiLoader className="w-4 h-4 animate-spin" /> Saving...</>
                      ) : (
                        <><FiSend className="w-4 h-4" /> Save</>
                      )}
                    </Button>
                  </div>
                  {emailSaveMsg && (
                    <div className={`flex items-center gap-1.5 text-xs ${emailSaveMsg.includes('success') ? 'text-green-700' : 'text-destructive'}`}>
                      {emailSaveMsg.includes('success') ? <FiCheckCircle className="w-3.5 h-3.5" /> : <FiAlertCircle className="w-3.5 h-3.5" />}
                      {emailSaveMsg}
                    </div>
                  )}
                  {emailSaved && (
                    <div className="flex items-center gap-1.5 text-xs text-green-700">
                      <FiCheckCircle className="w-3.5 h-3.5" />
                      Email verified and synced to schedule.
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Delivery Schedule */}
              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FiClock className="w-4 h-4 text-primary" />
                    Delivery Schedule
                  </CardTitle>
                  <CardDescription>Your daily analysis delivery configuration.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 rounded-md bg-secondary/30">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">Frequency</p>
                      <p className="text-sm font-medium">{schedule?.cron_expression ? cronToHuman(schedule.cron_expression) : 'Daily at 7:00'}</p>
                    </div>
                    <div className="p-3 rounded-md bg-secondary/30">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">Timezone</p>
                      <p className="text-sm font-medium">{schedule?.timezone ?? 'America/New_York'}</p>
                    </div>
                  </div>
                  {schedule?.next_run_time && (
                    <div className="p-3 rounded-md bg-secondary/30">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">Next Delivery</p>
                      <p className="text-sm font-medium">{new Date(schedule.next_run_time).toLocaleString()}</p>
                    </div>
                  )}

                  {/* Schedule Toggle */}
                  <Separator className="bg-border/30" />
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">Schedule Status</p>
                      <p className="text-xs text-muted-foreground">
                        {!emailSaved ? 'Save recipient email first to enable' : schedule?.is_active ? 'Delivering daily reports' : 'Schedule is paused'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge className={schedule?.is_active ? 'bg-green-600/15 text-green-700 border-green-300' : 'bg-muted text-muted-foreground border-border'}>
                        {schedule?.is_active ? 'Active' : 'Paused'}
                      </Badge>
                      <Button variant={schedule?.is_active ? 'outline' : 'default'} size="sm" onClick={handleToggleSchedule} disabled={scheduleToggling || !emailSaved} className="gap-1.5">
                        {scheduleToggling ? (
                          <FiLoader className="w-3.5 h-3.5 animate-spin" />
                        ) : schedule?.is_active ? (
                          <><FiPause className="w-3.5 h-3.5" /> Pause Schedule</>
                        ) : (
                          <><FiPlay className="w-3.5 h-3.5" /> Activate Schedule</>
                        )}
                      </Button>
                    </div>
                  </div>
                  {!emailSaved && (
                    <div className="flex items-center gap-2 p-2.5 rounded-md bg-amber-500/10 border border-amber-300/40">
                      <FiAlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                      <p className="text-xs text-amber-700">You must save a recipient email above before the schedule can be activated.</p>
                    </div>
                  )}
                  {scheduleError && (
                    <div className="flex items-center gap-2 text-xs text-destructive">
                      <FiAlertCircle className="w-3.5 h-3.5" />
                      {scheduleError}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Watchlist Manager */}
              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FiActivity className="w-4 h-4 text-primary" />
                    Watchlist Manager
                  </CardTitle>
                  <CardDescription>Add or remove stock tickers for daily analysis.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Add Ticker */}
                  <div className="flex gap-2">
                    <Input placeholder="Enter ticker symbol (e.g. NVDA)" value={newTicker} onChange={(e) => setNewTicker(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addTicker() }} className="text-sm" />
                    <Button onClick={addTicker} disabled={!newTicker.trim()} className="gap-1.5">
                      <FiPlus className="w-4 h-4" /> Add
                    </Button>
                  </div>

                  {/* Ticker Table */}
                  <div className="border border-border/40 rounded-lg overflow-hidden">
                    <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-secondary/30 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      <div className="col-span-2">#</div>
                      <div className="col-span-8">Ticker</div>
                      <div className="col-span-2 text-right">Action</div>
                    </div>
                    <ScrollArea className="max-h-60">
                      {watchlist.length === 0 ? (
                        <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                          No tickers in your watchlist. Add one above.
                        </div>
                      ) : (
                        watchlist.map((ticker, i) => (
                          <div key={ticker} className="grid grid-cols-12 gap-2 px-4 py-2.5 items-center border-t border-border/20 hover:bg-secondary/20 transition-colors">
                            <div className="col-span-2 text-xs text-muted-foreground">{i + 1}</div>
                            <div className="col-span-8">
                              <span className="text-sm font-semibold tracking-wide">{ticker}</span>
                            </div>
                            <div className="col-span-2 text-right">
                              <Button variant="ghost" size="sm" onClick={() => removeTicker(ticker)} className="h-7 w-7 p-0">
                                <FiTrash2 className="w-3.5 h-3.5 text-muted-foreground hover:text-destructive" />
                              </Button>
                            </div>
                          </div>
                        ))
                      )}
                    </ScrollArea>
                  </div>
                  <p className="text-xs text-muted-foreground">{watchlist.length} ticker{watchlist.length !== 1 ? 's' : ''} in watchlist</p>
                </CardContent>
              </Card>

              {/* Execution History */}
              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FiClock className="w-4 h-4 text-primary" />
                    Execution History
                  </CardTitle>
                  <CardDescription>Recent scheduled runs and their results.</CardDescription>
                </CardHeader>
                <CardContent>
                  {Array.isArray(scheduleLogs) && scheduleLogs.length > 0 ? (
                    <ScrollArea className="max-h-48">
                      <div className="space-y-2">
                        {scheduleLogs.map((log) => (
                          <div key={log?.id ?? `log-${Math.random()}`} className="flex items-center justify-between p-2.5 rounded-md bg-secondary/20">
                            <div className="flex items-center gap-2">
                              {log?.success ? (
                                <FiCheckCircle className="w-4 h-4 text-green-600" />
                              ) : (
                                <FiAlertCircle className="w-4 h-4 text-destructive" />
                              )}
                              <div>
                                <p className="text-sm font-medium">{log?.success ? 'Successful' : 'Failed'}</p>
                                <p className="text-xs text-muted-foreground">
                                  {log?.executed_at ? new Date(log.executed_at).toLocaleString() : 'Unknown time'}
                                </p>
                              </div>
                            </div>
                            <Badge variant="outline" className="text-xs">
                              Attempt {log?.attempt ?? 1}/{log?.max_attempts ?? 3}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-4">No execution history available yet.</p>
                  )}
                  <div className="mt-3">
                    <Button variant="outline" size="sm" onClick={loadScheduleLogs} className="gap-1.5 w-full">
                      <FiRefreshCw className="w-3.5 h-3.5" /> Refresh History
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Back to Dashboard */}
              <div className="text-center">
                <Button variant="outline" onClick={() => setActiveTab('dashboard')} className="gap-1.5">
                  <FiBarChart2 className="w-4 h-4" /> Back to Dashboard
                </Button>
              </div>
            </div>
          )}
        </main>

        {/* ===== FOOTER ===== */}
        <footer className="border-t border-border/30 mt-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">StockPulse - Automated Stock Intelligence</p>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span>{watchlist.length} tickers tracked</span>
              <span className="text-border">|</span>
              <span>Schedule: {schedule?.is_active ? 'Active' : 'Paused'}</span>
            </div>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  )
}
