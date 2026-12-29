import {X, Plus, Minus, Maximize, ChevronRight, ChevronLeft, Check, MicOff, Mic, Settings, Camera, Armchair, UsersRound, AlignLeft, BookOpen, NotebookPen, Laptop, Link, Copy, UserRoundPlus, Flame, Star, Clock3, BellOff, Leaf, ArrowUpFromLine, Sparkles, DoorOpen, Timer, Send, Coffee, Trees, Building2, House, GraduationCap, Shuffle, RotateCw, Heart, CircleHelp, CircleStop, Play, Pause, MapPin, SquarePen, FlipHorizontal2, Clock, Volume2, VolumeX, Sun, Moon, ArrowRight} from 'lucide'

const symbols={X, Plus, Minus, Maximize, ChevronRight, ChevronLeft, Check, MicOff, Mic, Settings, Camera, Armchair, UsersRound, AlignLeft, BookOpen, NotebookPen, Laptop, Link, Copy, UserRoundPlus, Flame, Star, Clock3, BellOff, Leaf, ArrowUpFromLine, Sparkles, DoorOpen, Timer, Send, Coffee, Trees, Building2, House, GraduationCap, Shuffle, RotateCw, Heart, CircleHelp, CircleStop, Play, Pause, MapPin, SquarePen, FlipHorizontal2, Clock, Volume2, VolumeX, Sun, Moon, ArrowRight}
export function icon(name,size=20,fill='none'){
  const path=symbols[name].map(([el,attrs])=>`<${el} ${Object.entries(attrs).map(([k,v])=>`${k}="${v}"`).join(' ')}/>`).join('')
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
}
// Tiny illustrated buttons for the in-world controls.
const drawings={
  auc:`<path d="M5 55V22l16-5V9L32 4l11 5v8l16 5v33Z" fill="#edb579"/><path d="M4 23l17-5m22 0 17 5M20 10l12-5 12 5M5 54h54" stroke-width="4"/><path d="M24 54V34q0-8 8-12 8 4 8 12v20z" fill="#518c8c"/><path d="M32 29v25M10 31h7v12h-7zm37 0h7v12h-7z" stroke-width="2.5" fill="#ace3db"/><path d="m32 18-4-4a2.56 2.56 0 0 1 4-3 2.56 2.56 0 0 1 4 3Z" fill="#f88f7e" stroke-width="1.7"/><path d="M20 59h24" stroke-width="4"/>`,
  alarm:`<g fill="#f99e88"><path d="M8 23C-1 11 15-1 23 10Z"/><path d="M41 10c9-10 23 2 15 13Z"/></g><path stroke-width="5" d="m20 50-5 7m29-7 5 7"/><circle cx="32" cy="33" r="22" fill="#a5d4c4"/><circle cx="32" cy="33" r="18" fill="#fffaf0"/><path d="M32 20v13l8 5" stroke-width="3.4"/><circle cx="32" cy="33" r="2.4" fill="#f48b77"/><path d="m22 24 4-3" stroke="white" stroke-width="3"/>`,
  map:`<path d="M5 16 24 8l17 7 18-8v41l-18 7-17-7-19 8Z" fill="#a5d9e7"/><path d="M24 8v40l17 7V15Z" fill="#fbebbe"/><path d="M13 31q4-15 19-12t17 13q3 13-8 14l-12-3q-13 4-16-12Z" fill="#aed68b" stroke-width="1.7"/><path d="M16 35q7 6 12 3t8-10" stroke-dasharray="3 4" fill="none"/><path d="M35 32Q14 9 35 7q20 2 0 25Z" fill="#f9907d"/><circle cx="35" cy="16" r="3" fill="#fff"/>`,
  shirt:`<path d="M28 9q2-7 8-3t-4 9v3L14 29h36L33 18" fill="none"/><path d="m23 20-9 3L4 35l10 8 5-5v19h27V38l4 5 10-8-10-12-10-3q-7 14-17 0Z" fill="#f59e97"/><path d="M23 20q9 22 17 0M20 51h24" fill="none" stroke="#fff2dc" stroke-width="2"/><path d="M32 46q-11-8-5-10 3-1 5 2 4-5 7 0 1 3-7 8" stroke="none" fill="#fff6dd"/>`,
  hearts:`<path d="M30 55Q-6 32 8 19q9-8 21 3 8-12 19-5 16 13-18 38Z" fill="#ff8892"/><path d="M48 30Q27 15 37 8q6-4 11 2 5-7 12-1 6 7-12 21Z" fill="#ffbd98"/><path d="M12 29q0-5 5-6" stroke="#fff8e5" fill="none" stroke-width="4"/>`,
  seat:`<rect x="13" y="7" width="38" height="35" rx="10" fill="#94caba"/><path d="M16 45v11h6l2-10m15 0 2 10h6V44" fill="#ba865e"/><rect x="13" y="32" width="38" height="17" rx="4" fill="#b8ddba"/><rect x="6" y="26" width="12" height="24" rx="6" fill="#94caba"/><rect x="46" y="26" width="12" height="24" rx="6" fill="#94caba"/><path d="M18 41h27M32 17v3"/>`,
  photo:`<path d="M20 16l5-8h14l5 8" fill="#f1ad90"/><rect x="5" y="16" width="54" height="37" rx="7" fill="#a6cfea"/><circle cx="32" cy="34.5" r="14" fill="#fff6e6"/><circle cx="32" cy="34.5" r="9" fill="#7c8da0"/><path d="M29 32l2-2" stroke="white" stroke-width="4"/><circle cx="50" cy="23" r="2.8" fill="#fff"/>`,
  chat:`<path d="M16 47Q5 45 5 33V22Q5 10 20 10h23q15 0 15 13v12q0 12-15 12H29L17 56Z" fill="#fff4d9"/><path stroke-width="6" d="M20 29h.1m11 0h.1m11.5 0h.1"/>`,
  cafe:`<path d="M10 23h44v33H10Z" fill="#f5cf90"/><path d="M17 56V35h12v21m6-20h13v11H35Z" fill="#9ecfc4"/><path d="m5 19 7-12h40l7 12v6q-3 7-11 0-5 7-11 0-5 7-11 0-5 7-10 0-8 7-11 0Z" fill="#ef9185"/><path d="m21 9-4 11m14-11-1 11M42 9l3 11" stroke="#ffefcb" stroke-width="6"/>`
}
export function art(name,w=32){
  return `<svg width="${w}" height="${w}" viewBox="0 0 64 64" stroke="#704638" stroke-width="3.25" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true">${drawings[name]}</svg>`
}

