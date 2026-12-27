import { appleMobile, sharePhoto, PhotoPreview } from './Photos.tsx'
import { Library } from './Library.tsx'
import { examples } from './examples.ts'
import type { Role } from './catalog.ts'
import { selectRole } from './inspect.ts'
import type { Selection, Inspection } from './inspect.ts'
import { Keynote } from './Keynote.tsx'
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Dices,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Box,
  Check,
  ChevronDown,
  CircleHelp,
  Copy,
  FileJson,
  Share,
  Film,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  LoaderCircle,
  Play,
  Pause,
  ScanLine,
  Shuffle,
  Tags,
  X,
  Move3D,
  Space,
  PanelTop,
  Scan,
  SplitSquareHorizontal,
} from 'lucide-react'
import '@fontsource-variable/inter/index.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import {
  isDiagram,
  darkPaper,
  styles,
  palettes,
  views,
  first,
  clamp,
  shuffle,
  validateModel,
  type Study,
  type Model,
} from './studies.ts'
import { sample, estimate, type Sample } from './reference.ts'
import { printPNG, printGIF, deployment, deployAngle, cycleMs } from './export.ts'
import { Draft, home } from './render.ts'
import type { Note } from './kit.ts'
import { identity, programs, readStudy, studySearch } from './grammar.ts'
import './style.css'

// Load the drawing key's typeface while the page is still online.
void document.fonts?.load('14px "IBM Plex Mono"').catch(() => {})

const viewIcons = [Box, Move3D, PanelTop, SplitSquareHorizontal, Scan, Move3D]
const localApp = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
const localResearch = localApp && location.protocol === 'http:' && location.hostname !== '[::1]'
const trackNewForm =
  ['abedrechsler.com', 'www.abedrechsler.com'].includes(location.hostname) &&
  location.pathname === '/wesjonesgenerator'
const getName = (s: Study) => s.model?.title || identity(s.seed, s.form).title
const slug = (s: Study) =>
  getName(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-') +
  '-' +
  s.seed

function Swatch({ id }: { id: number }) {
  const s = styles[id]
  return (
    <span className="swatch" style={{ background: s.field }}>
      <i style={{ background: s.accent }} />
    </span>
  )
}
function History({ back, next, disabled }: { back: () => void; next: () => void; disabled: boolean }) {
  return (
    <div className="history">
      <button title="Previous drawing (←)" disabled={disabled} onClick={back}>
        <ArrowLeft />
      </button>
      <button title="Next drawing (→)" onClick={next}>
        <ArrowRight />
      </button>
    </div>
  )
}
function App() {
  const [book, setBook] = useState<Study[]>(() => [readStudy(location.search)])
  const [index, setIndex] = useState(0)
  const diagramLabels = useState(true),
    jonesLabels = useState(false)
  const [randomStyle, setRandomStyle] = useState(false)
  const lastStyle = useRef([0, 6])
  const [refStudy, setRefStudy] = useState<Study>()
  const [refMode, setRefMode] = useState(false)
  const [brief, setBrief] = useState(''),
    [photos, setPhotos] = useState<Sample[]>([])
  const [loading, setLoading] = useState(false),
    [error, setError] = useState(''),
    [reading, setReading] = useState(false)
  const [menu, setMenu] = useState(() =>
    new URLSearchParams(location.search).has('library') ? 'library' : '',
  )
  const [requestPart, requestSelection] = useState(() => new URLSearchParams(location.search).get('part'))
  const [pose, move] = useState(home(book[index].view)),
    [notes, setNotes] = useState<Note[]>([])
  const [selected, setSelected] = useState<Selection>()
  const [info, setInfo] = useState<Inspection>()
  const [size, resize] = useState(0),
    [copied, setCopied] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null),
    draft = useRef<Draft | null>(null),
    file = useRef<HTMLInputElement>(null)
  const reference = localApp && refMode && refStudy
  // Keep playback transient. Only commit a slider value to the study and its
  // share URL on pause or a manual edit, never once per animation frame.
  const study = reference || book[index]
  const [playhead, setPlayhead] = useState<number | null>(null)
  const playing = playhead !== null && !reference
  const phase = useRef(0)
  const printJob = useRef<AbortController | null>(null)
  const [printProgress, setPrintProgress] = useState<number | null>(null)
  const [printError, setPrintError] = useState('')
  const [photo, setPhoto] = useState<File>()
  const holdPlayback = appleMobile && (printProgress !== null || menu === 'photo')
  useEffect(() => {
    if (menu !== 'photo') setPhoto(undefined)
  }, [menu])
  useEffect(() => () => printJob.current?.abort(), [])
  const s = useMemo(() => (playing ? { ...study, spread: playhead } : study), [study, playing, playhead])
  const style = styles[s.style]
  useLayoutEffect(() => {
    if (!playing || holdPlayback) return
    let request: number
    let previous = performance.now()
    function tick(now: number) {
      // One half turn of the cosine opens the mechanism, the next closes it.
      const elapsed = Math.min(100, Math.max(0, now - previous))
      if (elapsed >= 1000 / 32) {
        previous = now
        phase.current = (phase.current + (elapsed * Math.PI * 2) / cycleMs) % (2 * Math.PI)
        setPlayhead(deployment(phase.current))
      }
      request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(request)
  }, [playing, holdPlayback])
  const diagram = isDiagram(s.style)
  const [labels, setLabels] = diagram ? diagramLabels : jonesLabels
  useEffect(() => {
    lastStyle.current[diagram ? 0 : 1] = s.style
    if (!reference) {
      const search = studySearch(study) + (menu === 'library' ? '&library=1' : '')
      if (location.search !== search) window.history.replaceState(null, '', location.pathname + search)
    }
  }, [study, reference, diagram, menu])
  function family(i: number) {
    update({ style: lastStyle.current[i] }, true)
  }
  const ViewIcon = viewIcons[s.view]
  const dialog = ['reference', 'help', 'parts', 'sources', 'seed', 'library', 'photo'].includes(menu)
  const toggle = (name: string) => setMenu(menu === name ? '' : name)
  const cancel = useRef<AbortController | null>(null)
  function update(patch: Partial<Study>, keepOpen = false) {
    const newStudy = { ...s, ...patch }
    if (reference) setRefStudy(newStudy)
    else setBook((list) => list.map((item, i) => (i === index ? newStudy : item)))
    if ('form' in patch || 'view' in patch) move(home(newStudy.view))
    if (!keepOpen) setMenu('')
  }
  function pauseDeploy(value = s.spread) {
    if (value !== s.spread) phase.current = 0
    setPlayhead(null)
    update({ spread: value })
  }
  function toggleDeploy() {
    if (playing) return pauseDeploy()
    phase.current = deployAngle(s.spread, phase.current > Math.PI)
    setPlayhead(s.spread)
  }
  function go(i: number) {
    if (i < 0) {
      const prev = { ...s, seed: s.seed === 1 ? 999999999 : s.seed - 1 }
      setBook([prev, ...book])
      setMenu('')
      move(home(prev.view))
      return
    }
    const target = clamp(i, 0, book.length)
    const next = book[target] || { ...s, seed: (s.seed % 999999999) + 1 }
    if (target === book.length) setBook([...book, next])
    setIndex(target)
    setMenu('')
    move(home(next.view))
  }
  function random() {
    if (reference) {
      update({ style: shuffle(s).style })
      return
    }
    const next = shuffle(s, randomStyle)
    setBook([...book.slice(0, index + 1), next])
    setIndex(index + 1)
    setMenu('')
    move(home(next.view))
  }
  function inspectExample(role: Role, here: boolean) {
    if (!here) {
      const example = examples[role]
      if (!example) return
      const [form, seed] = example
      setPlayhead(null)
      setRefMode(false)
      setBook([...book.slice(0, index + 1), { form, seed, style: s.style, spread: 60, view: 0, explode: 0 }])
      setIndex(index + 1)
      move(home(0))
    }
    requestSelection(role)
    setMenu('')
  }
  function zoom(f: number) {
    move((p) => ({ ...p, zoom: clamp(p.zoom * f, 0.38, 4) }))
  }
  function startGenerator() {
    setRefMode(false)
    setMenu('')
    if (reference) move(home(book[index].view))
  }
  useLayoutEffect(() => {
    const engine = (draft.current = new Draft())
    const observer = new ResizeObserver(() => resize((i) => i + 1))
    observer.observe(canvas.current!)
    return () => {
      observer.disconnect()
      engine.destroy()
    }
  }, [])
  useLayoutEffect(() => setSelected(undefined), [s.seed, s.form, s.model])
  useLayoutEffect(() => {
    const next = draft.current?.draw(canvas.current!, s, pose, labels, false, selected)
    if (next) setNotes(next)
    setInfo(draft.current?.info)
    if (requestPart && draft.current?.model) {
      setSelected(selectRole(draft.current.model.parts, requestPart))
      requestSelection(null)
    }
  }, [s, pose, labels, size, selected, requestPart])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        cancel.current?.abort()
        setMenu('')
        return
      }
      if (
        dialog ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)
      )
        return
      if (e.code === 'Space' && (e.target as HTMLElement).tagName === 'BUTTON') return
      if (
        e.code === 'Space' ||
        (e.key === 'Tab' && document.activeElement === document.body && !e.shiftKey)
      ) {
        e.preventDefault()
        if (!e.repeat) random()
      }
      if (e.key === 'ArrowRight' && !reference) go(index + 1)
      if (e.key === 'ArrowLeft' && !reference) go(index - 1)
      if (e.key === '0') move(home(s.view))
      if (e.key === '+' || e.key === '=') zoom(1.15)
      if (e.key === '-') zoom(1 / 1.15)
      if (e.key.toLowerCase() === 'd' && !e.repeat) family(diagram ? 1 : 0)
      if (e.key.toLowerCase() === 'l') setLabels(!labels)
    }
    function outside(e: PointerEvent) {
      if (!dialog && !(e.target as Element).closest('[data-popup]')) setMenu('')
    }
    window.addEventListener('keydown', key)
    window.addEventListener('pointerdown', outside)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('pointerdown', outside)
    }
  })
  async function loadFiles(list: FileList | null) {
    if (!list?.length) return
    setError('')
    setReading(true)
    try {
      const files = Array.from(list)
      if (files[0].name.endsWith('.json')) {
        const input = JSON.parse(await files[0].text())
        const model = validateModel(input.model || input)
        const preset =
          input.model &&
          Number.isInteger(input.style) &&
          Number.isInteger(input.view) &&
          views[input.view] &&
          Number.isFinite(input.explode ?? input.spread)
        setRefStudy({
          ...first,
          model,
          explode: preset ? clamp(input.explode ?? input.spread, 0, 100) : 0,
          style: preset && styles[input.style] ? input.style : s.style,
          view: preset ? input.view : 0,
        })
        move(home(preset ? input.view : 0))
        setRefMode(true)
        setMenu('')
        setBrief(model.title)
        setPhotos([])
      } else {
        if (photos.length + files.length > 5) throw Error('Choose up to five photographs.')
        setPhotos([...photos, ...(await Promise.all(files.map((f) => sample(f))))])
      }
    } catch (err) {
      setError(
        err instanceof Error && err.name === 'Error'
          ? err.message
          : 'Use JPEG, PNG or WebP photos, or a valid model JSON file.',
      )
    } finally {
      setReading(false)
      if (file.current) file.current.value = ''
    }
  }
  async function interpret(ai: boolean) {
    setError('')
    setLoading(true)
    const controller = (cancel.current = new AbortController())
    try {
      let model: Model
      if (ai) {
        const result = await fetch('/api/interpret', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ brief, photos: photos.map((p) => p.url) }),
          signal: controller.signal,
        })
        if (!result.headers.get('content-type')?.includes('json'))
          throw Error('Run the local app to use Codex research.')
        const data = await result.json()
        if (!result.ok) throw Error(data.error)
        model = validateModel(data)
      } else model = estimate(brief, photos)
      model.source = ai ? 'Codex study' : 'Instant study'
      setRefStudy({ ...first, style: s.style, model, view: 0, spread: 0 })
      setRefMode(true)
      setMenu('')
      move(home(0))
    } catch (err) {
      if (!controller.signal.aborted) setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }
  async function download(kind: 'png' | 'gif' | 'copy' | 'json' | 'photo') {
    if (printJob.current) return
    const link = document.createElement('a')
    let blob: Blob
    const job = new AbortController()
    printJob.current = job
    setPrintError('')
    setMenu('')
    try {
      if (kind === 'json') blob = new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' })
      else if (kind === 'gif') {
        setPrintProgress(0)
        blob = await printGIF(
          draft.current!,
          canvas.current!,
          s,
          pose,
          labels,
          phase.current > Math.PI,
          job.signal,
          setPrintProgress,
        )
      } else blob = await printPNG(draft.current!, canvas.current!, s, pose, labels)
      if (job.signal.aborted) return
    } catch (error) {
      if (!job.signal.aborted) {
        if (kind === 'gif') {
          const reason =
            error instanceof Error && error.message.startsWith('Could not ')
              ? error.message
              : 'Could not start GIF export. Reload this tab and retry.'
          setPrintError(reason)
        } else setPrintError('Export failed. Please try again.')
      }
      return
    } finally {
      printJob.current = null
      setPrintProgress(null)
    }
    if (kind === 'photo' || (kind === 'gif' && appleMobile)) {
      // Encoding outlasts the original tap. Share a GIF from a fresh gesture
      // and keep the file available if the user cancels the native sheet.
      const file = new File([blob], slug(s) + (kind === 'gif' ? '.gif' : '.png'), { type: blob.type })
      if (kind === 'gif' || (await sharePhoto(file)) === 'unavailable') {
        setPhoto(file)
        setMenu('photo')
      }
      return
    }
    if (kind === 'copy') {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        setCopied(true)
        setTimeout(() => setCopied(false), 1800)
        setMenu('')
        return
      } catch {
        kind = 'png'
      }
    }
    link.href = URL.createObjectURL(blob)
    link.download = slug(s) + '.' + kind
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 5000)
  }
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const pts = fingers.current
  const tap = useRef<{ id: number; x: number; y: number } | null>(null)
  function stopTracking(id: number) {
    pts.delete(id)
    if (tap.current?.id === id) tap.current = null
  }
  const keynote = info && <Keynote info={info} />
  const pop = (name: string, child: React.ReactNode) =>
    menu === name ? <div className={'popover ' + name}>{child}</div> : null
  const history = <History disabled={false} back={() => go(index - 1)} next={() => go(index + 1)} />
  return (
    <main
      className={reference ? 'reference' : 'works'}
      data-public={!localApp}
      data-dark={darkPaper(s.style)}
      data-ink={s.style}
      style={{ '--paper': style.paper } as React.CSSProperties}
      onClick={(e) => {
        if (e.detail && (e.target as Element).closest('button'))
          (e.target as Element).closest('button')?.blur()
      }}
    >
      <header>
        <div className="brand">
          <strong>WJA</strong> Generator
        </div>
        {localApp && (
          <nav>
            <button className={!refMode ? 'on' : ''} onClick={startGenerator}>
              <Box />
              Generator
            </button>
            <button
              className={refMode ? 'on' : ''}
              onClick={() => {
                if (playing) pauseDeploy()
                if (refStudy && !refMode) {
                  setRefMode(true)
                  move(home(refStudy.view))
                } else setMenu('reference')
              }}
            >
              <ScanLine />
              Reference
            </button>
          </nav>
        )}
        <div className="actions">
          <div className="viewtools">
            <div data-popup>
              <button
                className="view"
                aria-label={`Drawing view, ${views[s.view]}`}
                title="Drawing view"
                aria-expanded={menu === 'view'}
                onClick={() => toggle('view')}
              >
                <ViewIcon />
                <span>{views[s.view]}</span>
                <ChevronDown />
              </button>
              {pop(
                'view',
                views.map((view, i) => {
                  const Icon = viewIcons[i]
                  return (
                    <button key={view} onClick={() => update({ view: i })}>
                      <Icon />
                      {view}
                      {i === s.view && <Check />}
                    </button>
                  )
                }),
              )}
            </div>
            <button
              className={'tag ' + (labels ? 'checked' : '')}
              aria-pressed={labels}
              title="Toggle labels (L)"
              onClick={() => setLabels(!labels)}
            >
              <Tags />
            </button>
          </div>
          <button
            title="About WJA Generator and drawing controls"
            aria-haspopup="dialog"
            onClick={() => setMenu('help')}
          >
            <CircleHelp />
          </button>
          <div data-popup>
            <button
              className="export"
              disabled={printProgress !== null}
              aria-label={copied ? 'Copied' : 'Export'}
              onClick={() => toggle('export')}
            >
              <ArrowDownToLine />
              <span>{copied ? 'Copied' : 'Export'}</span>
              <ChevronDown />
            </button>
            {pop(
              'export',
              <>
                {appleMobile && (
                  <button className="photosAction" onClick={() => download('photo')}>
                    <Share />
                    <span>
                      Save PNG to Photos<small>Choose Save Image</small>
                    </span>
                  </button>
                )}
                <button onClick={() => download('png')}>
                  <ImageIcon />
                  Download PNG
                </button>
                {!reference && (
                  <button onClick={() => download('gif')}>
                    <Film />
                    {appleMobile ? 'Export GIF' : 'Download GIF'} <span className="loopCount">2 loops</span>
                  </button>
                )}
                <button onClick={() => download('copy')}>
                  <Copy />
                  Copy image
                </button>
                {!reference && (
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(location.href)
                        setCopied(true)
                        setTimeout(() => setCopied(false), 1800)
                        setMenu('')
                      } catch {
                        setMenu('seed')
                      }
                    }}
                  >
                    <Copy />
                    Copy study link
                  </button>
                )}
                {reference && (
                  <button onClick={() => download('json')}>
                    <FileJson />
                    Save model JSON
                  </button>
                )}
              </>,
            )}
          </div>
        </div>
      </header>
      {(printProgress !== null || printError) && (
        <div className="printStatus" role="status">
          {printError || 'Rendering GIF ' + printProgress + '%'}
          <button
            onClick={() => {
              printJob.current?.abort()
              setPrintError('')
            }}
          >
            {printError ? 'Dismiss' : 'Cancel'}
          </button>
        </div>
      )}
      <div className="stage">
        <canvas
          tabIndex={0}
          aria-label="Architectural drawing. Click a part to inspect it or blank space to clear. Drag to orbit, scroll to zoom, Space to shuffle."
          ref={canvas}
          onContextMenu={(e) => e.preventDefault()}
          onDoubleClick={() => move(home(s.view))}
          onPointerDown={(e) => {
            tap.current =
              pts.size === 0 && e.button === 0 && !e.shiftKey
                ? { id: e.pointerId, x: e.clientX, y: e.clientY }
                : null
            e.currentTarget.setPointerCapture(e.pointerId)
            pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
            e.currentTarget.blur()
          }}
          onPointerMove={(e) => {
            const prev = pts.get(e.pointerId)
            if (!prev) return
            const down = tap.current
            if (down) {
              if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) return
              tap.current = null
            }
            const dx = e.clientX - prev.x,
              dy = e.clientY - prev.y
            const other = Array.from(pts.entries()).find(([id]) => id !== e.pointerId)?.[1]
            if (other)
              zoom(
                Math.hypot(other.x - e.clientX, other.y - e.clientY) /
                  Math.max(1, Math.hypot(other.x - prev.x, other.y - prev.y)),
              )
            else if (e.shiftKey || e.buttons === 2) move((p) => ({ ...p, x: p.x + dx, y: p.y + dy }))
            else
              move((p) => ({
                ...p,
                angle: p.angle - dx * 0.008,
                tilt: clamp(p.tilt + dy * 0.006, 0, Math.PI / 2),
              }))
            pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
          }}
          onPointerUp={(e) => {
            const down = tap.current
            stopTracking(e.pointerId)
            if (!down || down.id !== e.pointerId || Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 5)
              return
            const rect = e.currentTarget.getBoundingClientRect()
            setSelected(
              draft.current?.pick(
                (e.clientX - rect.left) / rect.width,
                (e.clientY - rect.top) / rect.height,
                selected,
              ),
            )
          }}
          onPointerCancel={(e) => stopTracking(e.pointerId)}
          onLostPointerCapture={(e) => stopTracking(e.pointerId)}
          onWheel={(e) => zoom(Math.exp(-clamp(e.deltaY, -80, 80) * 0.0026))}
        />
        <section className="caption">
          <div className="captionHead">
            <div className="fig">
              {!reference ? (
                <button onClick={() => setMenu('seed')} title="Open a seed">
                  SEED {s.seed} <ChevronDown />
                </button>
              ) : (
                s.model?.source || 'Reference'
              )}
              <span />
            </div>
            <h1>{getName(s)}</h1>
            {((labels && notes.length > 0) || info) && (
              <button className="parts" onClick={() => setMenu('parts')}>
                {labels ? notes.length + (info ? 1 : 0) + ' parts' : 'Part details'} <ChevronDown />
              </button>
            )}
            {!!s.model?.links?.length && (
              <button className="sources" onClick={() => setMenu('sources')}>
                Sources ↗
              </button>
            )}
          </div>
          {(labels || info) && (
            <ol className={info ? 'inspecting' : ''}>
              {labels &&
                notes.map((a, i) => (
                  <li key={i}>
                    <b>{i + 1}</b>
                    {a.name}
                  </li>
                ))}
              {keynote}
            </ol>
          )}
        </section>
      </div>
      <footer>
        {!reference ? (
          history
        ) : (
          <button className="edit" onClick={() => setMenu('reference')}>
            Edit reference
          </button>
        )}
        <div className="dock">
          <div data-popup className="choice">
            <button onClick={() => (reference ? setMenu('reference') : toggle('forms'))}>
              <span className="formicon">{reference ? <ScanLine /> : <Box />}</span>
              <span className="stack">
                <small>{reference ? 'Source' : 'Program'}</small>
                <strong>{reference ? 'Reference' : programs[s.form]}</strong>
              </span>
              <ChevronDown />
            </button>
            {pop(
              'forms',
              <>
                {programs.map((name, i) => (
                  <button key={name} onClick={() => update({ form: i })}>
                    {name}
                    {s.form === i && <Check />}
                  </button>
                ))}
                <button className="vary" onClick={random}>
                  <Dices />
                  Random seed
                </button>
              </>,
            )}
          </div>
          <div data-popup className="choice">
            <button
              title="Drawing style (D switches families)"
              aria-expanded={menu === 'styles'}
              onClick={() => toggle('styles')}
            >
              <Swatch id={s.style} />
              <span className="stack">
                <small>
                  {!reference && randomStyle ? (
                    <>
                      <Dices /> Random
                    </>
                  ) : diagram ? (
                    'Diagram'
                  ) : (
                    'Wes Jones'
                  )}
                </small>
                <strong>{style.name}</strong>
              </span>
              <ChevronDown />
            </button>
            {pop(
              'styles',
              <>
                {['Wes Jones', 'Diagram'].map((familyName, group) => (
                  <section key={familyName} aria-label={familyName}>
                    <h3>{familyName}</h3>
                    <div className="inks">
                      {palettes.map(
                        ({ name, id: i }) =>
                          isDiagram(i) === (group === 1) && (
                            <button
                              key={name}
                              data-style={i}
                              aria-pressed={s.style === i}
                              onClick={() => {
                                if (!reference) setRandomStyle(false)
                                update({ style: i })
                              }}
                            >
                              <Swatch id={i} />
                              {name}
                              {s.style === i && <Check />}
                            </button>
                          ),
                      )}
                    </div>
                  </section>
                ))}
                {!reference && (
                  <div className="randomRow">
                    <button
                      className="randomStyle"
                      role="switch"
                      aria-checked={randomStyle}
                      onClick={() => {
                        setRandomStyle(!randomStyle)
                        setMenu('')
                      }}
                    >
                      <Dices /> Random style on new form
                      <span aria-hidden="true" />
                    </button>
                  </div>
                )}
              </>,
            )}
          </div>
          <div className="sliders">
            {(['spread', 'explode'] as const).map((prop) => {
              const deploy = prop === 'spread'
              if (reference && deploy) return null
              const name = deploy ? 'Deploy' : 'Explode'
              return (
                <div key={prop} className="explode">
                  <span>
                    {deploy ? (
                      <button
                        className={playing ? 'deployPlay playing' : 'deployPlay'}
                        aria-label={playing ? 'Pause Deploy animation' : 'Play Deploy animation'}
                        title={playing ? 'Pause Deploy animation' : 'Play Deploy animation'}
                        onClick={toggleDeploy}
                      >
                        {playing ? <Pause /> : <Play />}
                      </button>
                    ) : (
                      <Layers />
                    )}
                    {name}
                  </span>
                  <input
                    aria-label={name}
                    type="range"
                    min={0}
                    max={100}
                    value={s[prop]}
                    onPointerUp={(e) => e.currentTarget.blur()}
                    onPointerDown={() => {
                      if (deploy && playing) pauseDeploy()
                    }}
                    onChange={(e) =>
                      deploy ? pauseDeploy(+e.target.value) : update({ explode: +e.target.value })
                    }
                    style={{ '--progress': s[prop] + '%' } as React.CSSProperties}
                  />
                </div>
              )
            })}
          </div>
          <button
            className="shuffle"
            onClick={() => {
              random()
              if (!trackNewForm || reference) return
              // Keep drawing offline, even if a content blocker or the counter is unavailable.
              void fetch('/wesjonesgenerator/new-form', {
                method: 'POST',
                headers: { 'X-WJA-Action': 'new-form' },
                credentials: 'omit',
                mode: 'same-origin',
                referrerPolicy: 'origin',
                keepalive: true,
              }).catch(() => {})
            }}
            title={reference ? 'Restyle (Space)' : 'Generate a new form (Space)'}
          >
            <Shuffle />
            {reference ? 'Restyle' : 'New form'}
            <kbd>
              <Space />
            </kbd>
          </button>
        </div>
      </footer>
      {dialog && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !loading) setMenu('')
          }}
        >
          <article
            className={menu === 'library' ? 'library' : undefined}
            role="dialog"
            aria-modal="true"
            aria-label={
              menu === 'help'
                ? 'About WJA Generator'
                : menu === 'photo'
                  ? photo?.type === 'image/gif'
                    ? 'GIF ready'
                    : 'Save to Photos'
                  : menu
            }
          >
            <button
              title="Close"
              className="close"
              onClick={() => {
                cancel.current?.abort()
                setMenu('')
              }}
            >
              <X />
            </button>
            {menu === 'photo' && photo ? (
              <PhotoPreview file={photo} close={() => setMenu('')} />
            ) : menu === 'library' ? (
              <Library
                includeReference={localApp}
                parts={draft.current?.model?.parts ?? []}
                onChoose={inspectExample}
              />
            ) : menu === 'seed' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const seed = Number(new FormData(e.currentTarget).get('seed'))
                  setBook([...book.slice(0, index + 1), { ...s, seed }])
                  setIndex(index + 1)
                  move(home(s.view))
                  setMenu('')
                }}
              >
                <h2>Open a seed</h2>
                <p>
                  Each number generates a repeatable structure within the selected program. Save the page URL
                  to return to this drawing.
                </p>
                <input
                  name="seed"
                  type="number"
                  min={1}
                  max={999999999}
                  aria-label="Seed"
                  required
                  defaultValue={s.seed}
                  onFocus={(e) => e.currentTarget.select()}
                  autoFocus
                />
                <button className="primary">Open</button>
              </form>
            ) : menu === 'parts' ? (
              <>
                <h2>{getName(s)}</h2>
                <ol>
                  {labels &&
                    notes.map((note, i) => (
                      <li key={i}>
                        <b>{i + 1}</b>
                        {note.name}
                      </li>
                    ))}
                  {keynote}
                </ol>
              </>
            ) : menu === 'sources' ? (
              <>
                <h2>Research sources</h2>
                {s.model?.links?.map((url, i) => (
                  <a className="sourceLink" href={url} key={i} rel="noreferrer" target="_blank">
                    {url}
                  </a>
                ))}
              </>
            ) : menu === 'help' ? (
              <div className="about">
                <h2>WJA Generator</h2>
                <p>
                  I fell in love with{' '}
                  <a
                    href="https://jonespartners.com/text.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="JONES,PARTNERS:ARCHITECTURE"
                  >
                    Wes Jones’s work
                  </a>{' '}
                  in architecture school. I studied his architectural style and rendering techniques, and I
                  keep coming back to his drawings. I love how a few hinges and a pair of rails can make a
                  whole building look ready to move.
                </p>
                <p>
                  Shoutout to Andrew Heumann, whose{' '}
                  <a
                    href="https://x.com/andrewheumann/status/2136877573623918783"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    tweet about his Brutalism Generator
                  </a>{' '}
                  inspired me to build WJA Generator.
                </p>
                <button className="openLibrary" onClick={() => setMenu('library')}>
                  Component library <ArrowRight />
                </button>
                <h3>Drawing controls</h3>
                <dl>
                  {Object.entries({
                    'Inspect a part': 'Click or tap',
                    Deselect: 'Click blank space',
                    Orbit: 'Drag',
                    Pan: 'Shift + drag',
                    Zoom: 'Scroll or pinch',
                    'Reset view': 'Double-click',
                  }).map(([action, gesture]) => (
                    <div key={action} className="shortcut">
                      <dt>{action}</dt>
                      <dd>{gesture}</dd>
                    </div>
                  ))}
                </dl>
                {trackNewForm && (
                  <p>
                    New form clicks are counted using a private code derived from your IP address.
                    The counter stores only the code and click total. It uses no cookies.
                  </p>
                )}
              </div>
            ) : (
              localApp &&
              menu === 'reference' && (
                <>
                  <h2>From reference</h2>
                  <p>Enter a building name, describe a structure, or add up to five photographs.</p>
                  <textarea
                    disabled={loading}
                    autoFocus
                    value={brief}
                    onChange={(e) => setBrief(e.target.value)}
                    maxLength={1800}
                    placeholder="e.g. Farnsworth House, or a two-story glass workshop on stilts with a steel service core"
                  />
                  <input
                    ref={file}
                    type="file"
                    multiple
                    hidden
                    accept="image/jpeg,image/webp,image/png,.json"
                    onChange={(e) => loadFiles(e.target.files)}
                  />
                  <button
                    className="drop"
                    disabled={loading || reading}
                    onClick={() => file.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      if (!loading && !reading) loadFiles(e.dataTransfer.files)
                    }}
                  >
                    <ImagePlus />
                    {reading ? 'Reading photos…' : 'Drop photos or browse files'}
                  </button>
                  {photos.length > 0 && (
                    <div className="photos">
                      {photos.map(({ url }, i) => (
                        <button
                          key={i}
                          title="Remove photo"
                          disabled={loading}
                          onClick={() => setPhotos(photos.filter((_, j) => j !== i))}
                        >
                          <img src={url} alt={'Photo ' + (i + 1)} />
                          <X />
                        </button>
                      ))}
                    </div>
                  )}
                  <p>
                    Instant study estimates the building shape from your description and photo outlines in
                    this browser.
                    {localResearch &&
                      ' Research sends the brief and photos to your signed-in Codex CLI and can search the web.'}{' '}
                    You can also reopen a saved model JSON file.
                  </p>
                  {error && <p role="alert">{error}</p>}
                  {loading ? (
                    <button className="busy" onClick={() => cancel.current?.abort()}>
                      <LoaderCircle />
                      Building study… Cancel
                    </button>
                  ) : (
                    <div className="options">
                      <button
                        className={localResearch ? undefined : 'primary'}
                        disabled={reading || (!brief.trim() && !photos.length)}
                        onClick={() => interpret(false)}
                      >
                        Instant study
                      </button>
                      {localResearch && (
                        <button
                          className="primary"
                          disabled={reading || (!brief.trim() && !photos.length)}
                          onClick={() => interpret(true)}
                        >
                          Research with Codex <ArrowRight />
                        </button>
                      )}
                    </div>
                  )}
                </>
              )
            )}
          </article>
        </div>
      )}
    </main>
  )
}
createRoot(document.querySelector('#root')!).render(<App />)
