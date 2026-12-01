import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, MotionConfig, useReducedMotion } from 'motion/react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowClockwise, DownloadSimple, X, Plus, Minus, Star, GraduationCap } from '@phosphor-icons/react';
import { albumSlug, resolveAlbum, adjacentIndex, clampZoom } from './album';
import { masonryLayout } from './mosaic.js';

const asset = name => `${import.meta.env.BASE_URL}assets/${name}`;
const spring = { type: 'spring', stiffness: 165, damping: 17 };

function NortheSignature() {
  return <span className="northe-signature"><span className="signature-prefix">made by</span><svg className="northe-wordmark" viewBox="70 365 950 145" role="img" aria-label="Northe"><title>Northe</title><image href={asset('northe-brandbook.png')} width="1122" height="1402" /></svg></span>;
}


function Header({ onReplay }) {
  return <header className="site-header"><img className="school-logo" src={asset('escola-creche-bebe-aba-transparente.png')} alt="Escola Creche Bebê Abá" width="1080" height="1080" /><span className="header-rule" aria-hidden="true" /><span className="event-name">Formatura do ABC</span>{onReplay && <button className="replay-button" onClick={onReplay} aria-label="Rever abertura" title="Rever abertura"><ArrowClockwise size={21} weight="bold" /></button>}</header>;
}

function Hero({ album, replay, onReplay }) {
  const reduced = useReducedMotion();
  const cover = album.photos.find(p => p.id === album.cover) || album.photos[0];
  const enter = (delay, y = 25) => ({ initial: reduced ? false : { opacity: 0, y }, animate: { opacity: 1, y: 0 }, transition: { ...spring, delay: reduced ? 0 : delay } });
  return <section className="hero-shell" aria-label={`Formatura do ABC de ${album.name}`}><Header onReplay={onReplay} /><div className="hero-content" key={replay}>
    <div className="hero-copy">
      <motion.p className="eyebrow" {...enter(0.08)}>Essa conquista tem nome</motion.p>
      <h1 className="child-name" aria-label={album.name}>{Array.from(album.name).map((letter, i) => <motion.span aria-hidden="true" key={i} initial={reduced ? false : { opacity: 0, y: 55, rotate: -8, scale: 0.8 }} animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }} transition={{ ...spring, delay: reduced ? 0 : 0.2 + i * 0.065 }}>{letter}</motion.span>)}</h1>
      <motion.h2 {...enter(0.55)}>Hoje, o palco é seu.</motion.h2>
      <motion.p className="hero-description" {...enter(0.67)}>As lembranças da sua formatura estão aqui.</motion.p>
      <motion.div className="hero-actions" {...enter(0.82)}>
        {album.zip && <motion.a whileHover={reduced ? {} : { y: -3, scale: 1.025 }} whileTap={{ scale: 0.97 }} className="primary-button desktop-primary" href={album.zip} download={`Formatura ABC - ${album.name}.zip`}><DownloadSimple size={23} weight="bold" />Baixar minhas fotos</motion.a>}
        <motion.a whileTap={{ scale: 0.97 }} className="primary-button mobile-primary" href="#album">Ver minhas fotos<ArrowDown size={23} weight="bold" /></motion.a>
        <a href="#album" className="explore-link">Explorar o álbum <ArrowDown size={18} weight="bold" /></a>
      </motion.div>
    </div>
    <div className="hero-portrait-area"><motion.div className="portrait-frame" initial={reduced ? false : { opacity: 0, scale: 0.82, y: 65, rotate: 3 }} animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }} transition={{ ...spring, delay: reduced ? 0 : 0.35, damping: 21 }}>{cover ? <img className="hero-portrait" src={cover.preview} alt={`Retrato de ${album.name} na formatura do ABC`} style={{ objectPosition: `${cover.focus.x}% ${cover.focus.y}%` }} fetchPriority="high" decoding="async" /> : <div className="portrait-empty"><GraduationCap size={82} weight="duotone" /><span>Um novo capítulo começa aqui.</span></div>}</motion.div>
      <motion.img className="decor-letter decor-a" src={asset('decor-a.png')} alt="" aria-hidden="true" {...enter(0.9, -100)} />
      <motion.img className="decor-letter decor-bc" src={asset('decor-bc.png')} alt="" aria-hidden="true" initial={reduced ? false : { opacity: 0, x: 100, y: -70, rotate: 15 }} animate={{ opacity: 1, x: 0, y: 0, rotate: 0 }} transition={{ ...spring, delay: reduced ? 0 : 1.05 }} />
    </div>
    {['star-left', 'star-right', 'star-small'].map((className, i) => <motion.span className={`decor-star ${className}`} key={className} aria-hidden="true" initial={reduced ? false : { scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...spring, delay: reduced ? 0 : 1.1 + i * 0.12 }}><Star weight="fill" /></motion.span>)}
  </div></section>;
}

function Lightbox({ album, index, onIndex, onClose }) {
  const dialog = useRef(null), stage = useRef(null), pointers = useRef(new Map()), gesture = useRef(null);
  const [zoom, setZoom] = useState(1), [pan, setPan] = useState({ x: 0, y: 0 });
  const photo = album.photos[index];
  const reset = () => { setZoom(1); setPan({ x: 0, y: 0 }); };
  const next = delta => { reset(); onIndex(adjacentIndex(index, delta, album.photos.length)); };
  const bounded = (x, y, scale = zoom) => {
    const r = stage.current?.getBoundingClientRect();
    return { x: Math.max(-(r?.width || 0) * (scale - 1) / 2, Math.min((r?.width || 0) * (scale - 1) / 2, x)), y: Math.max(-(r?.height || 0) * (scale - 1) / 2, Math.min((r?.height || 0) * (scale - 1) / 2, y)) };
  };
  useEffect(() => {
    const previous = document.activeElement, overflow = document.body.style.overflow, element = dialog.current;
    element.showModal(); document.body.style.overflow = 'hidden';
    return () => { element.close(); document.body.style.overflow = overflow; previous?.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => { reset(); }, [index]);
  function down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId); pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = [...pointers.current.values()];
    gesture.current = p.length === 2 ? { type: 'pinch', distance: Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y), zoom } : { type: zoom > 1 ? 'pan' : 'swipe', x: e.clientX, y: e.clientY, pan };
  }
  function move(e) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current, p = [...pointers.current.values()];
    if (g?.type === 'pinch' && p.length === 2 && g.distance > 0) { const z = clampZoom(g.zoom * Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y) / g.distance); setZoom(z); setPan(v => bounded(v.x, v.y, z)); }
    else if (g?.type === 'pan') setPan(bounded(g.pan.x + e.clientX - g.x, g.pan.y + e.clientY - g.y));
  }
  function up(e) {
    const g = gesture.current;
    if (g?.type === 'swipe' && Math.abs(e.clientX - g.x) > 55 && Math.abs(e.clientX - g.x) > Math.abs(e.clientY - g.y) * 1.2) next(e.clientX < g.x ? 1 : -1);
    pointers.current.delete(e.pointerId); gesture.current = null;
  }
  function changeZoom(delta) { const z = clampZoom(zoom + delta); setZoom(z); setPan(v => bounded(v.x, v.y, z)); }
  return <dialog ref={dialog} className="lightbox" aria-label={`Foto ${index + 1} de ${album.photos.length}, álbum de ${album.name}`} onCancel={e => { e.preventDefault(); onClose(); }} onKeyDown={e => { if (e.key === 'ArrowRight') { e.preventDefault(); next(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); next(-1); } }}>
    <div className="lightbox-topbar"><div className="lightbox-title"><strong>{album.name}</strong><span>Formatura do ABC</span></div><span className="photo-counter" aria-live="polite">{String(index + 1).padStart(2, '0')} / {String(album.photos.length).padStart(2, '0')}</span><button className="icon-button" onClick={onClose} aria-label="Fechar foto"><X size={25} weight="bold" /></button></div>
    <div ref={stage} className={`lightbox-stage ${zoom > 1 ? 'is-zoomed' : ''}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { pointers.current.clear(); gesture.current = null; }} onDoubleClick={() => { if (zoom > 1) reset(); else setZoom(2); }}><img key={photo.id} className="full-photo" src={photo.preview} alt={`Foto ${index + 1} da formatura de ${album.name}`} draggable="false" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }} /></div>
    <button className="lightbox-arrow previous icon-button" aria-label="Foto anterior" onClick={() => next(-1)}><ArrowLeft size={26} weight="bold" /></button><button className="lightbox-arrow next icon-button" aria-label="Próxima foto" onClick={() => next(1)}><ArrowRight size={26} weight="bold" /></button>
    <div className="lightbox-bottom"><div className="zoom-controls"><button className="icon-button" aria-label="Diminuir zoom" onClick={() => changeZoom(-0.5)} disabled={zoom === 1}><Minus size={22} weight="bold" /></button><button className="zoom-reset" onClick={reset} aria-label="Restaurar enquadramento">{Math.round(zoom * 100)}%</button><button className="icon-button" aria-label="Aumentar zoom" onClick={() => changeZoom(0.5)} disabled={zoom === 4}><Plus size={22} weight="bold" /></button></div><a className="download-photo" href={photo.original} download={photo.filename}><DownloadSimple size={21} weight="bold" /><span>Baixar foto</span></a></div>
    <p className="lightbox-hint">Deslize para ver mais fotos. Use dois dedos para ampliar.</p>
  </dialog>;
}

export function PhotoTile({photo,box,index,name,onOpen,reduced}) {
  const [source,setSource] = useState(photo.thumb), [failed,setFailed] = useState(false);
  function recover() {
    if (source === photo.thumb) setSource(photo.preview);
    else setFailed(true);
  }
  function activate() {
    if (!failed) { onOpen(index); return; }
    setFailed(false);setSource(`${photo.preview}?retry=${Date.now()}`);
  }
  return <motion.div className={`photo-card frame-${index%4} ${box.span>1?'wide-photo':''}`} style={{left:box.left,top:box.top,width:box.width,height:box.height}} initial={false} whileTap={reduced?{}:{scale:.985}} transition={{duration:.18}}>
    <button className="photo-tile" onClick={activate} aria-label={`${failed?'Recarregar':'Abrir'} foto ${index+1} de ${name}`}><img src={source} alt={`Memória ${index+1} da formatura de ${name}`} loading={index<6?'eager':'lazy'} decoding="async" width={photo.width} height={photo.height} onError={recover} onLoad={()=>setFailed(false)}/>{failed&&<span className="photo-retry"><ArrowClockwise size={27} weight="bold"/><span>Recarregar foto</span></span>}</button>
    <a className="download-thumbnail" href={photo.original} download={photo.filename} aria-label={`Baixar foto ${index+1} de ${name}`} title="Baixar foto original"><DownloadSimple size={19} weight="bold"/></a>
  </motion.div>;
}

function PhotoMosaic({album, onOpen}) {
  const container = useRef(null), [width, setWidth] = useState(0), reduced = useReducedMotion();
  useLayoutEffect(() => {
    const element = container.current;
    const measure = () => setWidth(element.getBoundingClientRect().width);
    measure(); const observer = new ResizeObserver(measure); observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const layout = masonryLayout(album.photos, width);
  return <div ref={container} className="photo-grid masonry-grid" style={{height:layout.height}} data-columns={layout.columns}>{layout.items.map((box,i) => {
    const photo = album.photos[i];
    return <PhotoTile key={photo.id} photo={photo} box={box} index={i} name={album.name} onOpen={onOpen} reduced={reduced}/>;
  })}</div>;
}

function Album({ album }) {
  const [opened, setOpened] = useState(null), reduced = useReducedMotion();
  return <><section className="album-section" id="album" aria-label={`Álbum de ${album.name}`}><div className="album-heading"><div><p className="section-eyebrow">Cada descoberta merece ser guardada</p><h2>Um dia inteiro para lembrar.</h2><p className="album-subtitle">As memórias de {album.name}</p></div>{album.zip && <a className="download-all" href={album.zip} download={`Formatura ABC - ${album.name}.zip`}><DownloadSimple size={22} weight="bold" /><span>Baixar todas as fotos</span></a>}</div>
    {album.photos.length > 0 ? <PhotoMosaic album={album} onOpen={setOpened}/> : <div className="album-pending"><GraduationCap size={50} weight="duotone" /><h3>As suas memórias estão chegando.</h3><p>Estamos preparando as fotos desse dia tão especial.</p></div>}
    {album.photos.length > 0 && <p className="gallery-note">Toque em uma foto para reviver cada detalhe.<span>{album.photos.length} memórias para guardar</span></p>}</section>{opened !== null && <Lightbox album={album} index={opened} onIndex={setOpened} onClose={() => setOpened(null)} />}</>;
}

export function App() {
  const [album, setAlbum] = useState(null), [status, setStatus] = useState('loading'), [replay, setReplay] = useState(0);
  const slug = albumSlug(window.location.pathname, import.meta.env.VITE_ALBUM_SLUG || '');
  useEffect(() => {
    if (!slug) { setStatus('welcome'); return; }
    const controller = new AbortController(), path = import.meta.env.VITE_ALBUM_SLUG ? `${import.meta.env.BASE_URL}album.json` : `/albums/${slug}/album.json`, url = new URL(path, window.location.href);
    fetch(url, { signal: controller.signal }).then(async r => { if (!r.ok) throw new Error('Álbum indisponível'); return r.json(); }).then(data => { setAlbum(resolveAlbum(data, url.href, slug)); setStatus('ready'); document.title = `${data.name} · Formatura do ABC | made by Northe`; }).catch(e => { if (e.name !== 'AbortError') setStatus('missing'); });
    return () => controller.abort();
  }, [slug]);
  const replayIntro = () => { window.scrollTo({ top: 0, behavior: 'smooth' }); setReplay(v => v + 1); };
  return <MotionConfig reducedMotion="user"><a href="#album" className="skip-link">Ir para as fotos</a>{status === 'ready' ? <main><Hero album={album} replay={replay} onReplay={replayIntro} /><Album album={album} /><footer className="site-footer"><p>Feito para guardar esse começo.</p><NortheSignature /></footer></main> : <main className="welcome-screen"><Header /><div className="welcome-content"><GraduationCap size={72} weight="duotone" /><h1>{status === 'loading' ? 'Preparando um momento especial…' : status === 'missing' ? 'Vamos encontrar suas memórias.' : 'Toda conquista tem uma história.'}</h1><p>{status === 'loading' ? 'O seu álbum já vai abrir.' : 'Abra o endereço individual que você recebeu para ver as fotos da formatura.'}</p>{status === 'missing' && <button className="primary-button" onClick={() => window.location.reload()}>Tentar novamente</button>}</div><footer className="welcome-footer"><NortheSignature /></footer></main>}</MotionConfig>;
}
