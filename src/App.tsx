import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity, AudioLines, ChevronDown, Compass, Disc3, Heart, Home, Library,
  ListMusic, LogIn, Menu, Music2, Pause, Play, Plus, Radio, Search, Settings2,
  Share2, SkipBack, SkipForward, Sparkles, Upload, Users, Volume2, X
} from 'lucide-react'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import type { User } from '@supabase/supabase-js'

type Track = { id: string; title: string; artist: string; album: string; duration: string; color: string; src?: string; file?: File }
const seedTracks: Track[] = [
  { id: 't1', title: 'Midnight City Lights', artist: 'The Night Owls', album: 'After Hours', duration: '3:42', color: 'violet' },
  { id: 't2', title: 'Golden Hour', artist: 'Mira Sol', album: 'Soft Focus', duration: '4:08', color: 'amber' },
  { id: 't3', title: 'Ocean Between Us', artist: 'Coastline', album: 'Blue Rooms', duration: '3:26', color: 'blue' },
  { id: 't4', title: 'Slow Motion', artist: 'Kairo', album: 'Almost Home', duration: '2:58', color: 'rose' },
  { id: 't5', title: 'Somewhere New', artist: 'June & July', album: 'Open Roads', duration: '3:51', color: 'green' },
  { id: 't6', title: 'Neon Dreams', artist: 'Luma', album: 'Night Drive', duration: '3:33', color: 'pink' },
]
const durationLabel = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

export default function App() {
  const [tracks, setTracks] = useState<Track[]>(seedTracks)
  const [current, setCurrent] = useState<Track>(seedTracks[0])
  const [playing, setPlaying] = useState(false)
  const [activeNav, setActiveNav] = useState('Home')
  const [query, setQuery] = useState('')
  const [liked, setLiked] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('tysonmusic:liked') || '["t2","t5"]') as string[] } catch { return ['t2', 't5'] } })
  const [playlist, setPlaylist] = useState<Track[]>([])
  const [showUpload, setShowUpload] = useState(false)
  const [showPlaylist, setShowPlaylist] = useState(false)
  const [playlistName, setPlaylistName] = useState('')
  const [playlistMessage, setPlaylistMessage] = useState('')
  const [savedPlaylists, setSavedPlaylists] = useState<{id:string;name:string;visibility:string}[]>([])
  const [playlistVisibility, setPlaylistVisibility] = useState<'public' | 'private'>('private')
  const [playbackRate, setPlaybackRate] = useState(1)
  const [showRoom, setShowRoom] = useState(false)
  const [showAuth, setShowAuth] = useState(false)
  const [showQueue, setShowQueue] = useState(false)
  const [roomCode, setRoomCode] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin')
  const [inviteCode, setInviteCode] = useState('')
  const [username, setUsername] = useState('')
  const [authUser, setAuthUser] = useState<User | null>(null)
  const [authBusy, setAuthBusy] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [volume, setVolume] = useState(() => { try { return Number(localStorage.getItem('tysonmusic:volume') || 72) } catch { return 72 } })
  const [mobileMenu, setMobileMenu] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const filtered = useMemo(() => {
    const base = activeNav === 'Liked Songs' ? tracks.filter(t => liked.includes(t.id))
      : activeNav === 'Your Library' ? tracks.filter(t => playlist.some(p => p.id === t.id) || t.file)
      : tracks
    return base.filter(t => `${t.title} ${t.artist} ${t.album}`.toLowerCase().includes(query.toLowerCase()))
  }, [activeNav, liked, playlist, query, tracks])

  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => setAuthUser(data.session?.user ?? null))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setAuthUser(session?.user ?? null))
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!playing || current.src) return
    const timer = window.setInterval(() => setElapsed(v => v + 1), 1000)
    return () => window.clearInterval(timer)
  }, [playing, current])

  useEffect(() => { try { localStorage.setItem('tysonmusic:liked', JSON.stringify(liked)) } catch { /* storage may be unavailable */ } }, [liked])
  useEffect(() => { try { localStorage.setItem('tysonmusic:volume', String(volume)) } catch { /* storage may be unavailable */ } }, [volume])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable
      if (typing || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.code === 'Space') { event.preventDefault(); setPlaying(value => !value) }
      else if (event.key === 'ArrowRight') { event.preventDefault(); nextTrack(1) }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); nextTrack(-1) }
      else if (event.key.toLowerCase() === 'l') toggleLike(current.id)
      else if (event.key === '/') { event.preventDefault(); document.querySelector<HTMLInputElement>('.search-box input')?.focus() }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [current, tracks])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !current.src) return
    audio.volume = volume / 100
    audio.playbackRate = playbackRate
    if (playing) void audio.play().catch(() => setPlaying(false))
    else audio.pause()
  }, [current, playing, volume, playbackRate])

  const playTrack = (track: Track) => {
    setCurrent(track); setElapsed(0); setPlaying(true)
    if (track.src && audioRef.current) {
      audioRef.current.src = track.src
      void audioRef.current.play().catch(() => setPlaying(false))
    }
  }
  const nextTrack = (direction: number) => {
    const index = tracks.findIndex(t => t.id === current.id)
    const next = tracks[(index + direction + tracks.length) % tracks.length]
    playTrack(next)
  }
  const toggleLike = (id: string) => setLiked(v => v.includes(id) ? v.filter(x => x !== id) : [...v, id])
  const savePlaylist = async () => {
    const name = playlistName.trim()
    if (!name) { setPlaylistMessage('Enter a playlist name.'); return }
    if (!supabase || !authUser) { setPlaylistMessage('Sign in and connect Supabase to save playlists.'); return }
    const { data, error } = await supabase.from('playlists')
      .insert({ owner_id: authUser.id, name, visibility: playlistVisibility })
      .select('id,name,visibility').single()
    if (error) { setPlaylistMessage(error.message); return }
    setSavedPlaylists(value => [data, ...value])
    setPlaylistName('')
    setPlaylistMessage('Playlist created successfully.')
    setShowPlaylist(false)
  }
  const uploadFiles = (files: FileList | null) => {
    if (!files) return
    const accepted = Array.from(files).filter(f => f.type.startsWith('audio/'))
    const added: Track[] = accepted.map((file, i) => ({
      id: `local-${Date.now()}-${i}`,
      title: file.name.replace(/\.[^.]+$/, ''),
      artist: 'Your uploads',
      album: 'Local files',
      duration: '—',
      color: ['violet', 'blue', 'green', 'amber'][i % 4],
      src: URL.createObjectURL(file),
      file,
    }))
    setTracks(v => [...added, ...v])
    if (added[0]) playTrack(added[0])
    setShowUpload(false)
  }
  const handleAuth = async () => {
    setAuthMessage('')
    if (!supabase) { setAuthMessage('Connect Supabase first: add your project URL and anon key to .env.'); return }
    if (!email.trim() || !password) { setAuthMessage('Enter your email and password.'); return }
    if (authMode === 'signup' && (!inviteCode.trim() || !username.trim())) { setAuthMessage('Invite code and username are required.'); return }
    setAuthBusy(true)
    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { invite_code: inviteCode.trim().toUpperCase(), username: username.trim(), display_name: username.trim() } },
        })
        if (error) throw error
        if (data.session) setAuthMessage('Account created. You are signed in.')
        else setAuthMessage('Account created. Check your email to confirm it, then sign in.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
        setAuthMessage('Signed in successfully.')
      }
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : 'Authentication failed. Please try again.')
    } finally {
      setAuthBusy(false)
    }
  }
  const handleSignOut = async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    setAuthMessage(error ? error.message : 'Signed out.')
    if (!error) setAuthUser(null)
  }
  const createRoom = () => {
    const code = Math.random().toString(36).slice(2, 8).toUpperCase()
    setRoomCode(code); setShowRoom(true)
  }

  const navItems = [
    { label: 'Home', icon: Home }, { label: 'Discover', icon: Compass },
    { label: 'Your Library', icon: Library }, { label: 'Liked Songs', icon: Heart },
  ]
  const cards = [
    { title: 'Late night drive', subtitle: 'A little after-hours energy', color: 'violet', icon: '✦' },
    { title: 'Easy mornings', subtitle: 'Take the day slowly', color: 'amber', icon: '☀' },
    { title: 'Deep focus', subtitle: 'Find your flow state', color: 'blue', icon: '◈' },
    { title: 'Good energy', subtitle: 'Only good things', color: 'green', icon: '↗' },
  ]

  return <div className="app-shell">
    <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
      <button className="brand" onClick={() => { setActiveNav('Home'); setMobileMenu(false) }}><span className="brand-mark"><AudioLines size={21}/></span><span>tyson<span className="brand-light">music</span></span></button>
      <div className="side-label">YOUR SPACE</div>
      <nav>{navItems.map(({ label, icon: Icon }) => <button key={label} className={activeNav === label ? 'nav-item active' : 'nav-item'} onClick={() => { setActiveNav(label); setMobileMenu(false) }}><Icon size={18}/>{label}</button>)}</nav>
      <div className="side-divider"/>
      <div className="side-heading"><span className="side-label">PLAYLISTS</span><button className="icon-button tiny" aria-label="Create playlist" onClick={() => { setPlaylistMessage(''); setShowPlaylist(true) }}><Plus size={16}/></button></div>
      {['Made for the moment', 'Tamil favourites', 'Sunday reset'].map((name, i) => <button className="playlist-link" key={name} onClick={() => setActiveNav('Your Library')}><span className={`playlist-dot dot-${i}`}/>{name}</button>)}
      <div className="sidebar-bottom"><div className="friends-card"><div className="friends-icon"><Users size={17}/></div><div><strong>Your circle</strong><span>Music is better together</span></div><button aria-label="Open listening room" onClick={createRoom}><Plus size={16}/></button></div><button className="nav-item muted" onClick={() => setShowAuth(true)}><Settings2 size={18}/>{authUser ? 'Account' : 'Sign in'}</button></div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <button className="mobile-menu icon-button" onClick={() => setMobileMenu(v => !v)} aria-label="Toggle menu"><Menu size={20}/></button>
        <div className="history-arrows"><button className="icon-button" onClick={() => setActiveNav('Home')} aria-label="Home"><ChevronDown className="back-chevron" size={18}/></button><button className="icon-button" onClick={() => setActiveNav('Discover')} aria-label="Discover"><ChevronDown className="forward-chevron" size={18}/></button></div>
        <label className="search-box"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="What do you want to listen to?"/>{query && <button onClick={() => setQuery('')} aria-label="Clear search"><X size={15}/></button>}</label>
        <div className="top-actions"><button className="room-top-button" onClick={createRoom}><Radio size={16}/> Listen together</button><button className="avatar-button" onClick={() => setShowAuth(true)}>{authUser?.email?.[0]?.toUpperCase() ?? 'J'}</button></div>
      </header>

      <div className="content-scroll">
        {activeNav === 'Home' && <section className="hero">
          <div className="hero-glow"/>
          <div className="hero-copy"><div className="eyebrow"><Sparkles size={13}/> YOUR MUSIC. YOUR PEOPLE.</div><h1>Every sound has<br/><em>a place here.</em></h1><p>A private music home for your circle. Find your next favourite, build a soundtrack, or press play together.</p><div className="hero-actions"><button className="primary-button" onClick={() => playTrack(tracks[0])}><Play size={16} fill="currentColor"/> Start listening</button><button className="secondary-button" onClick={createRoom}><Users size={16}/> Start a room</button></div></div>
          <div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="hero-disc"><div className="disc-label"><AudioLines size={30}/><span>TM</span></div></div><div className="floating-note note-one">♫</div><div className="floating-note note-two">♪</div><div className="hero-caption"><span className="live-dot"/> YOUR CIRCLE IS YOURS</div></div>
        </section>}

        <section className="section-block">
          <div className="section-heading"><div><div className="eyebrow muted-eyebrow">{activeNav === 'Home' ? 'A GOOD PLACE TO START' : 'YOUR COLLECTION'}</div><h2>{activeNav === 'Home' ? 'Made for your mood' : activeNav}</h2></div><button className="text-button" onClick={() => setActiveNav('Discover')}>Explore all <span>↗</span></button></div>
          {activeNav === 'Home' && <div className="mood-grid">{cards.map(card => <button className={`mood-card mood-${card.color}`} key={card.title} onClick={() => { setQuery(''); setActiveNav('Discover') }}><span className="mood-symbol">{card.icon}</span><span><strong>{card.title}</strong><small>{card.subtitle}</small></span><span className="card-arrow">↗</span></button>)}</div>}
        </section>

        <section className="section-block tracks-section">
          <div className="section-heading"><div><div className="eyebrow muted-eyebrow">A LITTLE SOMETHING TO PLAY</div><h2>{query ? 'Search results' : activeNav === 'Liked Songs' ? 'Songs you love' : 'The listening room'}</h2></div><button className="text-button" onClick={() => setShowUpload(true)}><Upload size={15}/> Add your music</button></div>
          <div className="track-table"><div className="track-header"><span>#</span><span>TITLE</span><span>ALBUM</span><span>TIME</span><span/></div>
            {filtered.map((track, i) => <div className={current.id === track.id ? 'track-row selected' : 'track-row'} key={track.id} onDoubleClick={() => playTrack(track)}><span className="track-number">{current.id === track.id && playing ? <AudioLines size={15}/> : String(i + 1).padStart(2, '0')}</span><button className="track-main" onClick={() => playTrack(track)}><span className={`cover cover-${track.color}`}>{track.file ? <Music2 size={20}/> : <Disc3 size={21}/>}</span><span className="track-meta"><strong>{track.title}</strong><small>{track.artist}</small></span></button><span className="album-name">{track.album}</span><span className="track-duration">{track.duration}</span><button className={liked.includes(track.id) ? 'like-button liked' : 'like-button'} onClick={() => toggleLike(track.id)} aria-label="Like song"><Heart size={16} fill={liked.includes(track.id) ? 'currentColor' : 'none'}/></button></div>)}
            {filtered.length === 0 && <div className="empty-state"><Music2 size={25}/><strong>No tracks found</strong><span>Try another search or add music from your device.</span></div>}
          </div>
        </section>

        <section className="circle-banner"><div className="circle-art"><Users size={27}/><span/><span/><span/></div><div className="circle-copy"><div className="eyebrow">GOOD MUSIC TRAVELS</div><h2>Your people. One room.</h2><p>Make a room, invite your friends, and hear the same moment together.</p></div><button className="primary-button" onClick={createRoom}>Create a room <Plus size={16}/></button></section>
        <footer className="footer"><span>TYSONMUSIC · YOUR CIRCLE, YOUR SOUND.</span><span>Made for listening together <Heart size={12}/></span></footer>
      </div>
    </main>

    <aside className={`now-playing-panel ${showQueue ? 'queue-open' : ''}`}>
      <div className="panel-top"><span>{showQueue ? 'UP NEXT' : 'NOW PLAYING'}</span><div><button className="icon-button tiny" onClick={() => setShowQueue(v => !v)} aria-label="Toggle queue"><ListMusic size={17}/></button><button className="icon-button tiny" onClick={() => setShowQueue(false)} aria-label="Close panel"><X size={16}/></button></div></div>
      {showQueue ? <div className="queue-list">{tracks.map((t, i) => <button key={t.id} className="queue-item" onClick={() => playTrack(t)}><span className={`cover cover-${t.color}`}><Disc3 size={18}/></span><span><strong>{t.title}</strong><small>{t.artist}</small></span>{i === 0 && <span className="queue-tag">NEXT</span>}</button>)}</div> : <><div className={`now-art art-${current.color}`}><div className="art-ring"/><div className="art-center"><AudioLines size={42}/><span>TM</span></div><div className="art-sticker">SIDE A<br/>VOL. 01</div></div><div className="now-track"><div><h3>{current.title}</h3><p>{current.artist}</p></div><button className={liked.includes(current.id) ? 'like-button liked' : 'like-button'} onClick={() => toggleLike(current.id)} aria-label="Like current song"><Heart size={19} fill={liked.includes(current.id) ? 'currentColor' : 'none'}/></button></div><div className="progress-wrap"><input className="seek-slider" aria-label="Seek song" type="range" min="0" max={audioRef.current?.duration || 100} step="0.1" value={Math.min(elapsed, audioRef.current?.duration || 100)} onChange={e => { const value = Number(e.target.value); if (audioRef.current && current.src) audioRef.current.currentTime = value; setElapsed(value) }}/><div className="time-row"><span>{durationLabel(elapsed)}</span><span>{audioRef.current?.duration ? durationLabel(audioRef.current.duration) : current.duration}</span></div></div><div className="player-controls"><button className="icon-button" aria-label="Previous" onClick={() => nextTrack(-1)}><SkipBack size={19} fill="currentColor"/></button><button className="play-button" aria-label={playing ? 'Pause' : 'Play'} onClick={() => setPlaying(v => !v)}>{playing ? <Pause size={19} fill="currentColor"/> : <Play size={19} fill="currentColor"/>}</button><button className="icon-button" aria-label="Next" onClick={() => nextTrack(1)}><SkipForward size={19} fill="currentColor"/></button></div><div className="volume-control"><Volume2 size={16}/><input type="range" min="0" max="100" value={volume} onChange={e => setVolume(Number(e.target.value))}/></div><label className="speed-control">Speed<select value={playbackRate} onChange={e => setPlaybackRate(Number(e.target.value))}><option value={0.5}>0.5×</option><option value={0.75}>0.75×</option><option value={1}>1×</option><option value={1.25}>1.25×</option><option value={1.5}>1.5×</option><option value={2}>2×</option></select></label><div className="player-note"><Activity size={14}/> Your personal listening space <span className="shortcut-hint">SPACE · PLAY / PAUSE</span></div></>}
    </aside>

    <div className="mobile-player"><span className={`cover cover-${current.color}`}><Disc3 size={18}/></span><span><strong>{current.title}</strong><small>{current.artist}</small></span><button onClick={() => setPlaying(v => !v)}>{playing ? <Pause size={19}/> : <Play size={19}/>}</button></div>
    <audio ref={audioRef} onTimeUpdate={e => setElapsed(e.currentTarget.currentTime)} onEnded={() => nextTrack(1)} />
    <input ref={fileRef} type="file" accept="audio/*" multiple hidden onChange={e => uploadFiles(e.target.files)}/>

    {showUpload && <div className="modal-backdrop" onClick={() => setShowUpload(false)}><div className="modal" onClick={e => e.stopPropagation()}><div className="modal-head"><div><div className="eyebrow">BUILD YOUR LIBRARY</div><h2>Add music</h2></div><button className="icon-button" onClick={() => setShowUpload(false)}><X size={19}/></button></div><button className="upload-drop" onClick={() => fileRef.current?.click()}><Upload size={25}/><strong>Choose audio files</strong><span>Pick audio files from this device. Local preview only in this first build.</span><small>MP3 · WAV · FLAC · M4A · OGG (browser support varies)</small></button><p className="modal-hint">Uploads are not yet sent to a shared server. Cloud music uploads will be enabled after the secure music backend is connected.</p></div></div>}

    {showPlaylist && <div className="modal-backdrop" onClick={() => setShowPlaylist(false)}><div className="modal" onClick={e => e.stopPropagation()}><div className="modal-head"><div><div className="eyebrow">YOUR COLLECTION</div><h2>New playlist</h2></div><button className="icon-button" onClick={() => setShowPlaylist(false)}><X size={19}/></button></div><label className="field-label">Playlist name<input value={playlistName} onChange={e => setPlaylistName(e.target.value)} maxLength={80} placeholder="Tamil favourites"/></label><label className="field-label">Visibility<select value={playlistVisibility} onChange={e => setPlaylistVisibility(e.target.value as 'public' | 'private')}><option value="private">Private · only me</option><option value="public">Public · all users</option></select></label><button className="primary-button full-button" onClick={savePlaylist}>Create playlist</button></div></div>}
    {showRoom && <div className="modal-backdrop" onClick={() => setShowRoom(false)}><div className="modal room-modal" onClick={e => e.stopPropagation()}><div className="modal-head"><div><div className="eyebrow"><Radio size={13}/> LISTEN TOGETHER</div><h2>Your room is ready</h2></div><button className="icon-button" onClick={() => setShowRoom(false)}><X size={19}/></button></div><div className="room-code">{roomCode}</div><p className="modal-hint">This is a preview room code. Live shared rooms will activate when the Supabase realtime backend is configured.</p><button className="primary-button full-button" onClick={() => navigator.clipboard?.writeText(roomCode)}><Share2 size={16}/> Copy room code</button></div></div>}

    {showAuth && <div className="modal-backdrop" onClick={() => setShowAuth(false)}><div className="modal auth-modal" onClick={e => e.stopPropagation()}><div className="modal-head"><div><div className="eyebrow">WELCOME TO YOUR CIRCLE</div><h2>{authUser ? 'Your account' : authMode === 'signup' ? 'Join TysonMusic' : 'Sign in'}</h2></div><button className="icon-button" onClick={() => setShowAuth(false)}><X size={19}/></button></div>{authUser ? <><p className="modal-hint">Signed in as <strong>{authUser.email}</strong></p><button className="secondary-button full-button" onClick={handleSignOut}>Sign out</button></> : <><div className="auth-tabs"><button className={authMode === 'signin' ? 'active' : ''} onClick={() => { setAuthMode('signin'); setAuthMessage('') }}>Sign in</button><button className={authMode === 'signup' ? 'active' : ''} onClick={() => { setAuthMode('signup'); setAuthMessage('') }}>Join with invite</button></div>{authMode === 'signup' && <><label className="field-label">Invite code<input value={inviteCode} onChange={e => setInviteCode(e.target.value.toUpperCase())} placeholder="Your invitation code" autoComplete="off"/></label><label className="field-label">Username<input value={username} onChange={e => setUsername(e.target.value)} placeholder="3–24 characters" autoComplete="username"/></label></>}<label className="field-label">Email<input value={email} onChange={e => setEmail(e.target.value)} type="email" placeholder="you@example.com" autoComplete="email"/></label><label className="field-label">Password<input value={password} onChange={e => setPassword(e.target.value)} type="password" placeholder="At least 8 characters" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}/></label><button className="primary-button full-button" onClick={handleAuth} disabled={authBusy}>{authBusy ? 'Please wait…' : <><LogIn size={16}/> {authMode === 'signup' ? 'Create account' : 'Continue'}</>}</button></>}{authMessage && <p className="auth-message">{authMessage}</p>}<p className="modal-hint">{isSupabaseConfigured ? 'Private, invitation-only accounts. A valid invitation is required to join.' : 'Connect your Supabase project to enable accounts.'}</p><p className="keyboard-help">SHORTCUTS&nbsp;&nbsp; SPACE Play/Pause · ← → Change track · L Like · / Search</p></div></div>}
  </div>
}