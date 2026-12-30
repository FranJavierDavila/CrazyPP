/* =====================================================================
 * CRAZY PING PONG · MOD90 (v3.8.0) · MOTOR DE AUDIO Y VOZ
 * =====================================================================
 * Artefacto REPRODUCIBLE generado por scripts/gen_mod90.py desde
 * c03_audio_voz.js. NO editar a mano: regenerar.
 *
 * · GameAudio completo: canales música/salón/BSO/voz, invariantes UNA
 *   MELODÍA, LRU de buffers, psicoacústica FEEL2 y resonancia espacial
 *   del Bloque A — VERBATIM de c03 salvo el wiring de dependencias.
 * · VOICE_B64/VOICE_B64_EN llegan como GETTERS VIVOS (c00 REASIGNA el
 *   binding cuando aterriza assets/audio/voz_*.json y dispara
 *   pp-voz-lista → reloadVoice: los getters leen SIEMPRE el banco actual).
 * · TLang/CONFIG_AUDIO los enchufa el shim (tras c00/c02) o el wrapper
 *   core/c03 (Node). Registro: exports ES + globalThis.PP_AUDIO.
 * ===================================================================== */

/* MOD90 · dependencias enchufables (antes: import de c00/c02). */
let TLang = null;
let CONFIG_AUDIO = null;
let __vozES = () => null;
let __vozEN = () => null;
export function initAudioEngine({ TLang: tl, CONFIG_AUDIO: ca, vozES, vozEN } = {}) {
  if (tl) TLang = tl;
  if (ca) CONFIG_AUDIO = ca;
  if (typeof vozES === 'function') __vozES = vozES;
  if (typeof vozEN === 'function') __vozEN = vozEN;
}

/* =====================================================================
 * AAA-1 · ACÚSTICA ESPACIAL POR SALA (ConvolverNode procedural ligero)
 * En paralelo al bus seco StereoPannerNode (regla SON7/SON8 intacta:
 * 0 rolloff Z, volumen igual en toda la mesa). Cero archivos en disco.
 * ===================================================================== */
const ARENA_ACOUSTICS = {
  pabellon:         { dur: 0.30, decay: 3.4, lp: 4200, wet: 0.11 },
  anfitrion:        { dur: 0.30, decay: 3.4, lp: 4200, wet: 0.11 },
  dojo:             { dur: 0.18, decay: 4.5, lp: 3200, wet: 0.085 },
  cabana:           { dur: 0.18, decay: 4.5, lp: 3200, wet: 0.085 },
  oeste:            { dur: 0.18, decay: 4.5, lp: 3200, wet: 0.085 },
  neon:             { dur: 0.36, decay: 2.9, lp: 5200, wet: 0.13 },
  valle_neon:       { dur: 0.36, decay: 2.9, lp: 5200, wet: 0.13 },
  observatorio:     { dur: 0.36, decay: 2.9, lp: 5200, wet: 0.13 },
  estacion_orbital: { dur: 0.36, decay: 2.9, lp: 5200, wet: 0.13 },
  magia:            { dur: 0.36, decay: 2.9, lp: 5200, wet: 0.13 },
  atardecer:        { dur: 0.26, decay: 3.6, lp: 4600, wet: 0.10 },
  artico:           { dur: 0.26, decay: 3.6, lp: 4600, wet: 0.10 },
  nocturna:         { dur: 0.26, decay: 3.6, lp: 4600, wet: 0.10 },
  rascacielos:      { dur: 0.26, decay: 3.6, lp: 4600, wet: 0.10 },
  locura:           { dur: 0.26, decay: 3.6, lp: 4600, wet: 0.10 },
  halloween:        { dur: 0.26, decay: 3.6, lp: 4600, wet: 0.10 },
  club:             { dur: 0.28, decay: 3.2, lp: 4000, wet: 0.105 },
  passthrough:      { dur: 0,    decay: 1.0, lp: 4000, wet: 0 },
};

const VOICE_FULL = {
  es: {
    'modo supervivencia aguanta el rallye': ['modo_supervivencia'],
    'modo partido buena suerte': ['modo_partido'],
    'bienvenido al partido buena suerte': ['bienvenido'],
    'bienvenido a crazy ping pong escoge una modalidad de juego': ['bienvenida_modo'],
    'pasajeros al tren partimos hacia dry gulch': ['mega_salida_dg'],
    'pasajeros al tren partimos hacia perdido': ['mega_salida_pd'],
    'pasajeros al tren partimos hacia bravos': ['mega_salida_br'],
    'en menos de 25 segundos llegaremos a dry gulch': ['mega_llega_dg'],
    'en menos de 25 segundos llegaremos a perdido': ['mega_llega_pd'],
    'en menos de 25 segundos llegaremos a bravos': ['mega_llega_br'],
    'pasajeros al tren partimos hacia gold dust': ['mega_salida_gd'],
    'pasajeros al tren partimos hacia silver creek': ['mega_salida_sc'],
    'en menos de 25 segundos llegaremos a gold dust': ['mega_llega_gd'],
    'en menos de 25 segundos llegaremos a silver creek': ['mega_llega_sc'],
    'cargamento de oro a buen recaudo': ['mega_oro'],
    'rival conectado a jugar': ['rival_conectado'],
    'rival desconectado': ['rival_desconectado'],
    'un jugador ha aceptado tu invitacion de duelo': ['duelo_acepta'],
    'un jugador ha aceptado tu invitacion de duelo ya': ['duelo_acepta'],
    'sala pabellon': ['sala_pabellon'],
    'sala neon': ['sala_neon'],
    'sala atardecer': ['sala_atardecer'],
    'sala artico': ['sala_artico'],
    'dificultad facil': ['dificultad_facil'],
    'dificultad media': ['dificultad_media'],
    'dificultad dificil': ['dificultad_dificil'],
    // r114 · fin de la academia con la voz del dueño (átomo tutfin)
    'ya sabes jugar bienvenido a crazy ping pong': ['tutfin'],
  },
  en: {
    'survival mode keep the rally going': ['modo_supervivencia'],
    'match mode good luck': ['modo_partido'],
    'welcome to the match good luck': ['bienvenido'],
    'welcome to crazy ping pong choose a game mode': ['bienvenida_modo'],
    'all aboard we are departing towards dry gulch': ['mega_salida_dg'],
    'all aboard we are departing towards perdido': ['mega_salida_pd'],
    'all aboard we are departing towards bravos': ['mega_salida_br'],
    'in less than 25 seconds we will arrive at dry gulch': ['mega_llega_dg'],
    'in less than 25 seconds we will arrive at perdido': ['mega_llega_pd'],
    'in less than 25 seconds we will arrive at bravos': ['mega_llega_br'],
    'all aboard we are departing towards gold dust': ['mega_salida_gd'],
    'all aboard we are departing towards silver creek': ['mega_salida_sc'],
    'in less than 25 seconds we will arrive at gold dust': ['mega_llega_gd'],
    'in less than 25 seconds we will arrive at silver creek': ['mega_llega_sc'],
    'the gold shipment is safe and sound': ['mega_oro'],
    'opponent connected let s play': ['rival_conectado'],
    'opponent disconnected': ['rival_desconectado'],
    'a player has accepted your duel invitation': ['duelo_acepta'],
    'gym arena': ['sala_pabellon'],
    'neon arena': ['sala_neon'],
    'sunset arena': ['sala_atardecer'],
    'arctic arena': ['sala_artico'],
    'easy difficulty': ['dificultad_facil'],
    'medium difficulty': ['dificultad_media'],
    'hard difficulty': ['dificultad_dificil'],
    // r119 · la frase del fin de academia EN se RETIRA: su átomo tutfin es
    // la toma EN CASTELLANO del dueño (no existe toma inglesa) y sonaba
    // español en el modo inglés — el bug que el dueño reportó. En ES se
    // conserva (voz del dueño en su idioma). Si el dueño graba la toma EN,
    // se re-añade aquí: 'you know how to play welcome to crazy ping pong'.
  },
};

/* PP_SFX_REALES-INICIO (generado por scripts/_son11_insertar.py — no editar a mano) */
// SON14 · fase 303 · LA PALA ES EL BOTE, AMORTIGUADO POR LA MADERA
// (sin muestras aparte) + variante CEMENTO + presets por MATERIAL
// (el dueño los usará según la mesa o la bola):
//   pala · NO tiene muestra propia: es EXACTAMENTE EL BOTE DE LA
//     GAMA ACTIVA procesado en runtime por audio_engine (_playReal):
//     low-pass SUAVE 2400 Hz (la madera de la pala redondea solo el
//     brillo del ataque — el cuerpo del bote queda intacto) + cola
//     al 85 % (la madera absorbe un poco de resonancia final) — el
//     dueño: «no uses otros sonidos diferentes... es exactamente el
//     bote pero amortiguado por el impacto sobre una superficie de
//     la madera de la pala».
//     El SAQUE suena así SOLO en el golpe real (paddle): al lanzar
//     la bola al aire NO suena NADA (serve mudo y sin tick en el
//     punto muerto — SON14).
//   cemento_mesa_a/b/c · «Cemento (mesa exterior)» — derivada FIEL
//     de m4a_mesa_a/b/c (×0.62 + low-pass 900 Hz): dura y sorda.
//   cristal_mesa_a/b/c · «Cristal (bola de vidrio)» — SÍNTESIS en
//     runtime (_genCristal: 0 KB en el HTML), muy distinta.
//   m4a_mesa_a/b/c · «Original (tu grabación)» — extracción fiel
//     del m4a (SON10) · DEFAULT del juego · TONO FIJO.
//   torneo_mesa_a/b/c · «Madera de torneo» (síntesis modal SON5/6).
//   real_mesa_a/b/c · «Salón real (vídeo)» (anillo ~1240 Hz).
//   son1_mesa_a/b/c · «Metálico (modelo físico)» (fase 289).
//   clasico_mesa · «MDF clásico» (la r62 original).
//   canto · red · suelo · compartidos (canto/red derivados de las
//     muestras del vídeo; suelo de la síntesis).
// El motor elige preset en _bufVariante leyendo pp_sfxbote_v1 y el
// VOLUMEN en pp_botevol (slider 0.3-2.5) con la curva de pegada
// 0.48+0.52·s^0.6. WAV 44100 Hz · mono · PCM 16-bit en base64.
// Fallback: síntesis.
const PP_SFX_REALES_B64 = {
  m4a_mesa_a: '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',
  m4a_mesa_b: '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',
  m4a_mesa_c: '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',
  cemento_mesa_a: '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vADIANEA2QDdAOAA4ADeANoA1ADMAMMAuACsAJ4AkACAAHAAXwBOAD0ALAAbAAsA/P/s/97/0P/E/7j/rv+k/5z/lf+P/4v/h/+F/4P/g/+E/4b/iP+M/5D/lf+a/6D/p/+u/7X/vP/E/8v/0v/a/+H/6P/v//X//P8BAAcADQATABkAHgAjACgALAAwADQANwA5ADsAPAA8ADwAPAA7ADoAOAA2ADQAMQAvACwAKgAoACYAJAAiACEAIAAeAB0AHAAcABsAGQAYABcAFQASABAADQAKAAYAAgD///r/9f/w/+v/5v/h/9z/1//S/87/yv/H/8T/wf+//77/vv++/7//wP/C/8X/yf/N/9H/1v/b/+D/5f/r//D/9v/7/wAABAAJAA4AEgAWABoAHQAgACMAJgAoACsALQAvADEAMgA0ADUANgA3ADgAOAA4ADgANwA2ADQAMgAwAC0AKgAmACIAHQAYABMADQAHAAAA+//0/+7/5//h/9v/1f/P/8r/xv/C/77/u/+5/7f/tv+2/7f/uP+6/73/wP/E/8j/zf/T/9n/3//m/+3/9P/8/wIACgARABgAHwAmACwAMgA3ADsAPgBBAEMARABFAEQAQwBBAD4AOwA3ADIALQAnACIAHAAWAA8ACQADAP//+f/0//D/7P/o/+X/4//h/+D/3//f/+D/4f/i/+T/5v/o/+r/7P/u//D/8v/0//X/9v/3//j/+P/4//f/9v/1//T/8v/x/+//7v/s/+v/6v/q/+n/6f/q/+v/7P/u//D/8//2//n//f8AAAQACQAOABIAFwAcACEAJQApAC0AMQA0ADYAOAA5ADoAOgA5ADgANgAzADAALAAnACMAHQAYABIACwAFAP//+f/y/+v/5f/f/9r/1f/Q/8z/yP/G/8P/wv/B/8H/wv/E/8b/yf/M/9D/1P/Z/97/5P/q//D/9v/8/wAABgAMABEAFgAbAB8AIwAmACkAKwAtAC4ALwAvAC8ALgAtACsAKQAnACQAIQAeABoAFwATAA8ADAAIAAUAAQD///z/+f/2//P/8f/v/+3/7P/r/+r/6f/o/+j/6P/o/+n/6f/q/+v/7P/t/+7/7//x//L/8//1//b/+P/5//v//P/9////AAAAAAEAAgAEAAQABQAGAAcACAAIAAkACQAKAAoACgAKAAoACgAKAAoACgAJAAkACAAIAAcABwAGAAUABAAEAAMAAgABAAAAAAAAAP/////+//7//f/9//3//P/8//z//P/8//z//P/8//3//f/9//3//v/+//7///////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  cemento_mesa_b: 'UklGRtRbAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YbBbAAAAAAAAAAAAAAAAAAAAAAAAAAABAAMABQAIAA0AFAAcACgANwBJAF8AeQCYALoA4QANATwBcAGnAeMBIgJkAqkC7wI3A38DxgMLBE0EiwTDBPUEHgU9BVMFXwVgBVgFRgUrBQgF3QSsBHQEOAT4A7QDbgMlA9sCkQJHAv4BtwFwASwB6QCoAGkALADx/7X/e/9C/wn/0v6b/mX+L/75/cT9kP1d/Sr9+fzI/Jj8afw8/BD85/vB+5/7gvtp+1f7TPtJ+077Xvt4+6H72fsk/ID86fxZ/cb9J/5w/pP+hP43/qX9zfyz+1360vga9zv1PfMo8QPv2uy26qXosubq5FrjD+IV4XrgTOCZ4HDh3eLp5Jvn8urq7nzznPg8/k4ExgqUEacY6h9GJ6Eu3TXePINDqUkoT91TpVdjWv1bXlx4W0dZylUKURZLAkTsO/IyNyniHhkUBQnR/aXyqucH3eHSW8mTwKW4qbGwq8mmAaNcoN6ehp5PnzGhH6QLqOOsk7IDuRvAvsfRzzrY3OCe6WjyIvu3AxMMJhThGzUjFip5MFA2kjs0QDBEf0cbSv9LJU2HTSJN9Ev9ST5HuENxP286uzRhLm8n9R8GGLgPHwdU/m31hey14xXbv9LJykvDWrwKtm6wmKuYp3ykUaIgofGgx6Gio4GmXqosr+C0ZrurwpfKEdP/20blye5s+BICoQv8FAoesybgLns2cj21QzVJ6U3JUc9U9lY+WKdYM1jmVsdU3lE3TttJ10Q1PwM5UDIsK6cj0hu9E3oLGgOv+kjy+enT4ejZStIKyznE5r0juP+yia7Tquun3qW6pIekS6UKp8Opc60RspO36b0BxcfMJtUH3lHn7PC++q8Eow57GBciVysaNEA8qkM5StVPaVTlVz5abVtvW0ha/leeVDNQz0qGRG89pjVJLXokXhsZEtEIrP/K9kzuTubp3jHYNtIHza7IMsWYwuLADcAXwPnAqsIexUfIE8xw0EvVjtol4Pvl+usR8ir4M/4aBM8JQg9nFDEZlx2QIRclKCi/KtssfS6mL1gwlTBfMLovqi4wLVErEClzJn4jNyCkHMsYshRjEOULQQeBAq790fj08yDvXeq15THh29y72NvURdECzhvLmciDxuHEt8MLw+HCOsMZxHzFY8fLybDMDtDd0xjYt9yv4fXmfew68h/4Hf4lBCwKIRD3FaAbDiE1JggrfC+FMxk3Ljq8PLw+KkABQT9B5UDzP2w+VDyuOX82zzKjLgYqACWcH+YZ7RO/DWwHBgGd+kP0Ce4A6DviyNy21xXT8M5Sy0bI08X/w8/CRcJhwiLDhsSJxiTJUswJ0D7U6Nj63WbjHekR7zH1bfuxAe8HEw4MFMcZMx9BJOIoCC2nMLYzLjYNOFE5+TkKOoY5dDjZNrw0JjIgL7Er4yfAI1EfnRquFY8QRwvkBW4A8vp69RXw1OrF5fzgh9x22NbUs9EUzwDNdst4ygLKD8qYypjLBc3ZzgzRl9Ny1pjZAd2p4Inkm+ja7EDxx/Vp+h7/3QOeCFYN+RF9FtUa+B7aInImtCmaLB0vODHnMic09TRPNTU1pzSoMzkyXjAbLnUrdCgdJXghjh1nGQ0ViRDnCzEHcAKv/ff4UvTK72brMuc143nfB9zn2CDWutO60SXQ/85KzgjOOc7azuzPatFQ05nVP9g924reHeLu5fPpIu5v8tD2OPud/+8DJgg1DBEQsRMLFxka0xw0Hzkh3CIdJPkkcCWCJTElfyRvIwciSyBBHvIbZRmiFrITnhBwDTIK7wavA34AZf1t+p/3AvWf8nnwl+777KjroOrh6WrpOelJ6ZfpHerU6rbrvuzl7SfvfvDl8Vrz2fRd9uX3bPnw+m784f1J/6IA7gEqA1YEdAWDBoYHfQhrCVEKMQsMDOQMuA2KDlkPJBDqEKoRXxIIE58TIRSIFNAU9RT0FMkUchTsEzcTUBI3Ee4PdA7LDPUK9QjPBocEIgKn/xv9hPro90/1v/I/8Nbti+tl6Wnnn+UL5LPinOHK4ELgBuAa4H3gMeEz4n/jEeXk5vDoLuuX7SLwx/J/9UL4CPvL/YIAKQO5BSwIewqiDJ0OZhD9EV4TihSBFUMW0xYyF2QXahdIFwEXlhYLFmMVnhS/E8gSuRGTEFkPCw6rDDsLvAkwCJgG9gRNA5wB6f80/oH81Pow+Zr3Ffam9FDzF/L+8AnwOu+U7hnuy+2q7bft8e1X7ubunu968HfxkPLD8wn1X/a+9yP5iPrn+z79h/7A/+QA8wHrAsoDkAQ8Bc8FSAapBvQGKwdQB2UHbgdtB2cHXQdTB0sHSAdMB1gHbQeJB6sH0gf5Bx0IOwhPCFUISwgvCP8HuAdcB+sGZQbMBSMFbQStA+UCGQJMAYEAvP/+/kv+pf0O/Yf8Evyt+1n7FPvd+rL6kvp5+mj6Xvpa+l76aPp6+pT6tPrX+vv6G/s0+0P7Rvs5+xz78Pq3+nX6Mfr0+cP5qfmr+dD5GvqN+ij76/vS/Nv9A/9DAJsBBAN5BPcFeQf8CHsK8wtfDboOABArETgSIhPlE34U6RQmFTIVDRW2FC8UeROSEn0ROxDNDjYNegucCaEHjQVnAzMB+v6//Ir6YPhI9kf0YPKZ8PTude0g7Pfq/ek06Z7oO+gM6BLoTei96F/pMuoz613ssO0o78Pwf/JZ9E/2XfiA+rb89/5AAYwD1AUSCEEKWwxaDjoQ9BGFE+kUGxYZF98XaRi2GMIYihgLGEMXMhbWFDATRBETD6UMAQovBzwEMgEg/hL7FPg09X3y+u+17bXrAuqh6Jbn4eaE5n3myuZp51Lof+np6oTsSO4p8BvyFPQI9u33uflm++z8SP52/3YASAHuAWsCwgL6AhkDJQMmAyQDJgMzA1MDjQPoA2gEEAXjBd8GAQhFCaUKGAySDQYPZhCiEagSaRPYE+cTjxPKEpcR+A/0DZcL7QgJBv0C3f+7/Kv5vPb/84DxSu9l7djrq+rk6YXplekU6gbrauxB7ojwO/NT9sr5lP2kAesFVgrODjsThxeYG1gfryKHJcwnbSlcKo8qACqsKJQmvyM1IAUcPhf0EToMJgbS/1b5zPJP7Prl5d8p2t7UGNDry2fImsWRw1bC8cFnwrnD5cXlyLLMPNFz1kLckeJF6ULwafec/rsFqgxOE44ZVB+QJDIpMC2CMCIzEDVJNs82pDbMNU40MDJ+L0MsiihkJN8fDhsBFswQfwsrBuMAtfuw9uDxUu0Q6SXll+Fu3q/bXdl51wbWAdVq1D3Ud9QW1RXWcNci2SXbc90I4N3i7OUu6ZvsLvDe86T3d/tQ/ycD+Aa6CmUO9BFfFaAYsRuLHikhhSOdJW0n8igsKhgrtisFLAQssysSKx8q2yhDJ1olHiOSILgdkxopF4ATnQ+LC1IH+gKP/hf6n/Ux8dfsm+iI5KfgBN2m2ZfW3tOE0Y7PBM7qzEPMEMxQzAHNH86mz5DR1tNy1l/ZltwS4M3jwufo6zrwsPRA+eP9jwI9B+QLfBD7FFwZlR2gIXQlDClgLGkvIjKDNIg2KzhmOTc6mzqSOhs6NznpNzE2ETSMMaUuYCvAJ8gjfR/jGgAW3BB+C/AFPQBy+pj0wO716Ejjxt1+2H/T2M6WysnGfcO9wJW+Db0svPi7crydvXe//cEqxfXIV81D0rDXj93S42rqRfFR+Hn/qwbVDeEUvxtcIqcokC4INP44Zj0yQVZEyEZ9SGxJj0nhSGBHC0XmQfg9TDnuM/AtYydcIPQYQBFaCVkBVflj8ZrpDeLS2vnTls22x2vCwb3FuYS2BbRRsm6xXLEesrCzELY2uRq9ssHwxsbMItPy2SLhnuhR8CP4AADTB4gPCxdHHisloyueMQ836DsfQKpDhEamSBFKxErBSgxKq0ikRv9DxkAFPck4HzQUL7gpGCRDHkcYNBIVDPYF5f/n+Qf0TO686F7jOd5T2bTUYtBlzMTIhMWrwj/ARb7BvLq7NLszu7m7yrxovpLAS8ORxmXKw86o0w7Z7d495fDr+vJJ+ssBbgkeEcQYSyCcJ6EuRDVvOw1BC0ZXSt9NllBxUmRTalN+Up5Qzk0TSnVFA0DLOeAyWStNI9UaDRIQCfv/6vb57Ubl7twM1bjNDMcbwfi7r7dMtNaxUrDBrySwdrGzs9K2yLqLvwvFOcsC0lPZFeEy6ZLxG/q1AkcLuRP0G+AjaCt7MgU5+D5GRONIw0zeTy1Sq1NVVClUKFNVUbNOSksjR0hCxjypNv8v2ChCIU0ZCxGLCN//GPdG7n3lztxP1BPML8S5vMa1aq+3qcGkmKBMneyahpklmc+Zi5tZnjWiF6f0rL2zXrvDw9PMd9aW4Bfr3vXSANoL2BazIU0sizZPQHxJ9lGhWWNgI2bNak5um3CpcXVxAHBNbWRpUWQiXupWvE6vRd07XzFUJtoaEg8dAx73NuuI3zfUYskqv6y1BK1JpZGe65hllAqR4Y7tjS+Opo9MkhqWBJv7oO2nxK9ouL/BrMsR1s/gyOvc9usB2gyKF+AhwisXNck9xEX2TE5Tv1g9XcFgRGPGZEdly2RYY/dgsV2UWatUBU+xSL5BPjpBMtspHyEjGPoOvAV//FbzWOqZ4SrZHtGFyXHC8LsTtuawdazMqPKl76PGonqiCqNzpLCmuqmKrRSyTrcqvZnDisrp0aPZoeHN6Q7yTvpzAmgKFxJrGVUgyCa4LB8y9zY9O+4+CkKRRIZG6Ue/SA5J2UgmSPxGYEVXQ+lAGz70Ong3rjOdL0srwCYDIhwdFBj0EsQNjghaAzH+FvkS9CjvXeqy5SzhzNyW2I3UtNAPzaXJesaVw/3AvL7avGG7WbrMucK5RLpXuwC9Q78hwpnFrMlVzpDTV9mg32Hmi+0O9dn81gTxDBQVJB0IJaMs2zOSOrFAH0bJSpxOilGIU41UlVSeU6tRwE7oSi9GpkBdOmsz5CviI34b0RL4CQwBK/hr7+nmvt7/1sXPIskpw+y9erndtSKzTLFhsGCwRbEKs6a1DLkwvQHCbcdkzdDTntq64Q/pifAW+KH/FgdjDnUVORyeIpQoDi4AM143IjtFPsNAmkLKQ1dERESXQ1ZCikA8Pnc7Rji0NM4woCw2KJ8j5h4YGkAVaBCaC94GPQK+/Wb5OvVA8Xvt7OmY5oDjpeAI3qrbi9ms1wvWqtSK06rSDNKx0ZfRwNEq0tPSutPc1DfWxteG2XTbjN3I3yTineQt59HphexG7w7y2/Sn93D6M/3v/6ACSAXiB20K5gxLD5kRzxPrFesXzhmUGzsdwR4kIGEhciJVIwMkeSSzJKwkYyTXIwcj8iGbIAQfLR0bG9EYUhajE8sQzw22CocHSAQDAcD9hfpd90/0Y/Ge7gjspul854/l5ON84lrhfuDq35vfkd/J30Hg9uDk4QnjYeTr5aXnjemi6+HtSvDb8pH1avhi+3b+oAHdBCcIeQvLDhgSWBWDGJAbdx4tIaYj2CW5JzwpWioJK0Mr/yo5KuwoFCeyJMYhVR5kGvwVJRHsC18GjwCO+m/0Su406EPikNwt1zDSrM2xyVDGmMOVwVLA1r8lwELBKsPaxUnJbc060p7XiN3l457qnPHI+AcAQwdjDk0V6xsnIuwnKi3PMc81Hzm4O5U9tD4VP7w+rz3zO5M5mTYSMwovkSq2JY0gKBuZFfYPUAq9BE7/FPoe9XrwNOxU6OPk5OFb30jdq9t/2sDZadlz2dfZkNqX2+Xcdd5A4ELicuTL5kXp2Ot97ivx2/OE9iD5p/sV/mMAkAKbBIIGRgjoCWoLzAwQDjYPPRAnEfQRoRIwE58T7BMYFCIUChTQE3QT9hJXEpcRthC2D5gOXg0HDJcKDQlsB7UF6wMRAikAOf5D/Ez6W/h09p303PI48bTvV+4m7STsVeu76lfqKuoy6nDq4eqE61bsV+2D7tnvV/H78sH0qPau+NH6D/1j/8kBPgS6BjcJrwsbDnIQrRLFFLMWcRj3GUEbShwOHYgdtR2VHSUdZhxbGwQaZRiCFl0U/BFlD50MqwmWBmUDIgDW/If5QfYO8/bvBu1E6rvnceVt47XhTuA934PeJN4g3njeK9834JnhT+NU5aHnMer77PbvGPNX9qf5/vxNAI0DsQauCX0MFQ9wEYsTYBXvFjYYNRntGWEakBp9GikamRnNGMoXkxYqFZQT1BHuD+cNwwuGCTUH0wRnAvf/hP0X+7f4aPY09B/yMfBv7uDsietu6pTp/Oiq6J7o1+hU6RHqDetC7KrtQe8B8eLy3vTt9gj5KPtG/Vv/YAFOAyAF0QZdCL8J9goADNwMiQ0HDlkOfw57DlAOAA6ODfwMTQyEC6QKsAmsCJsHgQZkBUUEKgMVAgkBCwAd/0L+ff3Q/D78yPtv+zP7FPsR+yn7XPul+wT8dfz0/H/9Ef6m/jv/y/9UANQASQGwAQoCVQKRAsAC4QL3AgMDBwMDA/oC7QLdAssCuQKnApcCiQJ8AnACZgJcAlMCSQJAAjUCKQIcAgwC+AHgAcABlwFlAScB3gCKACoAwf9N/9L+T/7G/Tj9p/wU/IH78fpm+uT5bPkD+ar4Zfg2+B/4Ivg/+Hb4xvgs+aj5N/rX+oT7PfwA/cv9mv5u/0EAFQHkAa0CbAMeBMIEVgXYBUcGowbsBiMHSQdeB2UHXQdKBy0HBgfZBqUGbAYvBu0FqAVgBRQFwwRuBBIEsANGA9QCWQLVAUkBtQAdAIP/6P5S/sP9Pv3G/F78CPzF+5f7fft4+4j7rvvn+zX8l/wK/Y79If7A/mr/GQDOAIUBOALlAokDHgSiBBEFZwWiBcEFwQWkBWoFFAWmBCIEjAPoAjoCiAHUACUAfv/g/k7+yf1S/ej8i/w5/PH7svt7+0z7I/sA++L6yfqz+qH6k/qH+n36dPpt+mj6ZPph+mH6Y/pq+nf6jPqr+tb6D/tW+637FfyO/Br9t/1m/iX/8v/JAKcBhgJhAzEE7wSTBRcGdAanBqsGfgYfBpAF0QTnA9QCoAFQAOz+eP3++4X6Ffm393X2V/Vm9K7zN/MI8yrzovN09KL1LfcT+VD73v21AM4DGweSCiUOxhFnFfcYZhylH6MiUyWnJ5MpDCsJLIQsdyzgK70qECndJiok/yBkHWUZEBVyEJkLlQZ2AU38J/cU8iLtYOjZ45jfqNsU2OPUHdLKz+7Nj8ywy1LLd8sdzEHN4M720HvTada22VrdTOGA5e3piO5F8xr4+/zcAbIGcAsLEHgUrBicHD8gjCN8JgkpLCviLCYu9y5TLzovqy6nLS0sQirmJx4l8CFgHnkaQhbGERINMQgxAyD+Cvn+8wnvOeqb5TvhJN1f2ffV9dJe0DzOksxmy7rKkMrmyrzLDs3WzhDRtNO61hza0t3S4RbmlepF7x70GPkn/kIDYQh3DXoSXxccHKYg8yT6KLQsFzAeM8I1/TfJOSI7BDxqPFM8uzujOgo58DZXNEIxsy2wKTwlXiAdG4AVkg9cCesCTvyP9cDu8ecy4ZXaLtQOzkrI8sIavtK5KrYys/awga/crg6vGrAAssG0WbjBvPHB3cd4zrDVdN2v5UzuM/dKAHwJrBLBG6IkNi1mNRo9P0TASopQjVW5WQNdX1/JYDphs2A0X8RcaVksVRpQQkq0Q4I8wjSILOojABviEasIc/9S9mLtueRu3JTUQM2CxmvACrtptpSyk69trSaswqtCrKKt36/vssa2V7uQwF7Grcxn03baxeE96crwVfjL/xgHLA70FGEbYiHpJukrVTAjNEs3xjmTO7E8Ij3tPBk8rDqvOC42MDPDL+8rwSdEI4IeiBljFB0PxAllBA3/xfmb9JrvzOo85vbhAt5q2jfXcNQb0j3Q2c7xzYXNlc0fziHPldB20r3UY9df2qjdM+H25OTo8+wX8UP1bPmF/YMBXAUICX0Mtw+xEmcV2RcGGu8blh39HiggGyHZIWYixiL9Igsj9CK5Ilki1SEuIWEgbR9SHgwdnBv/GTQYPBYWFMMRQw+aDMoJ2AbGA5wAX/0V+sf2fPM98BLtBeog52vk8eG6387dM9zw2gjafdlR2YTZF9oG20/c7t3e3xnimORU50bqZe2q8Az0f/f7+nT+4AE2BWwIewtbDgURchOfFYUXIxl2GnwbNhyiHMQcmxwrHHcbhBpVGfAXWRaWFKsSnxB2DjcM5QmGBx8FswJHAOH9gPsr+eX2s/SZ8p3ww+4P7YTrJOry6PDnIOeE5h7m8OX85UTmyeaN55Ho1OlW6xXtDu8/8aLzMvbq+ML7tP62AcEEygfJCrINfRAgE5EVyBe8GWcbwhzJHXceyR69HlMeix1lHOMaCRncFmAUnhGcDmQLAAh4BNoAMP2F+eb1X/L87snr0Ogc5rTjoeHp35Peot0b3f3cS90B3h/foOB+4rTkOOcA6gPtNfCK8/b2bPri/UkBmgTJB80Knw03EJESpxR4FgIYQhk3GuMaRhthGzcbzBojGkQZMRjxFooV/xNWEpUQvQ7TDNoK1AjGBrIEngKOAIj+jfyl+tL4GPd69frzm/Jf8UjwV++N7uvtcO0c7e/s6OwH7Uzttu1G7vru0e/I8NzxC/NR9Kr1E/eK+Az6l/ss/cf+ZgALArMDWwUCB6QIPwrPC1INwg4bEFoReRJzE0MU5BRRFYcVgBU6FbMU6hPeEpERBhBBDkcMHgrNB1sFzwIyAIv94fo7+KH1GvOu8GLuPuxG6oHo8+ai5ZHkxeNA4wTjE+Nt4xLkAOU25rLnb+ls66TtEfCw8nj1Y/ho+37+nAG6BM4H0Aq2DXgQDxNyFZsXhBkmG38cih1EHqwewh6FHvcdGx3zG4Qa1RjsFs8UhhIZEI0N7Ao7CIIFyAIUAG792vpg+AX20PPI8fHvUu7v7Mzr7OpS6v/p8+ks6qrqautp7KPtFO+28ITyd/SF9qj41voF/Sz/QgE/AxsFzwZUCKQJvAqYCzUMlAy2DJ0MSwzGCxELMwoxCRMI4AaeBVUECwPIAZIAcP9l/nj9rfwH/In7M/sF+//6Iftn+877U/zw/KD9XP4c/9n/iAAlAakBDgJQAmwCXwIqAs0BRwGbAM3/3v7T/bP8gvtI+gz51vet9pf1nPTD8w/zhvIr8gDyBfI78qHyNfP089z06fUW91/4wPky+7L8Ov7F/08B1AJRBMIFJAd2CLYJ4gr6C/wM6g3CDoQPMRDJEE0RvxEfEnASsxLnEg4TJxMwEygTDBPaEo4SJBKZEekQERAPD+ENhwz/CksJagdfBSoDzgBQ/rH7+Pgr9lHzcvCX7cvqFuiE5R3j7uD+3lfdAtwF22naMNph2vzaBdx63VnfnuFF5EXnleos7v/xAfYm+mH+pQLnBhkLMA8hE+EWaRquHakgVCOpJaInPClzKkYrsyu6K1wrmip0Ke4nCSbHIy0hPB76GmwXmROHDz8LywY2Ao392vgu9JXvHuvW5s3iDd+j25nY+NXG0wrSx9AA0LTP5M+M0KvRPdM81aXXb9qV3Q7h0OTU6AztbvHs9Xv6DP+TAwYIVgx5EGQUDBhqG3MeIyF0I2El5yYHKMAoEykDKZMoxieiJiwlaSNfIRMfjBzQGegW2hOuEGwNHQrIBnYDLwD7/N353Pb980Lxru5C7P/p5+f55TjkouI64QDg9d4c3nTdAd3E3L/c9txq3R3eEt9K4MXhheOI5c7nVeoa7RvwUfO59kv6AP7OAawFjwlsDTYR4hRkGLIbwB6FIfgjEybRJy0pJyq9KvEqxCo4KlMpGSiPJrokoSJLIL4dABsaGBIV8BG6DngLMQjqBKoBeP5Y+1D4ZfWc8vnvgO006xbpKudv5ebjkuJy4Yjg1N9Y3xXfDd9B37PfY+BS4YDi7OOV5XrnmOns63HuI/H88/T2Bvoq/VcAhgOvBsoJzQyzD3QSChVvF50ZjxtAHawezx+mIC4hZCFHIdcgEyD9Hpgd5xvtGbAXNhWGEqcPogx/CUYGAAO3/3L8OPkT9gjzH/Bd7cfqYegx5jjke+L74Lrfut753XjdNN0t3V7dxd1g3ivfI+BF4Y7i/eOQ5UfnIeke6z3tgO/l8Wv0EffS+a78of+nAr8F5ggZDFMPkhLQFQkZNhxQH1EiLyXjJ2MqpCycLkMwjDFxMucy6TJwMnoxBTASLqIruShaJY0hWB3GGOATsg5KCbUDBP5D+IPy1exI5+7h19wS2K7TvM9GzFrJAMdBxSPEq8PZw63EJcY8yO3KL8740T/W99oS4ILlN+si8TL3Vf15A40JgA9BFb4a6h+0JBAp7yxFMAgzLzW0NpI3xTdPNzA2bjQOMhsvnyuoJ0Mjfh5rGRoUnA4ACVoDuf0t+Mbyk+2i6ALkvt/i23fYh9UZ0zHR1M8Dz7zO/87Hzw7Rz9IA1ZjXjdrS3VvhHeUL6RntOvFi9Yf5nf2aAXYFJwmoDPAP+xLDFUUYfhptHBAeaB92IDohtyHuIeIhlCEHIT4gPB8CHpUc9RooGTEXFRXaEoUQHA6nCysJrQY0BMYBaP8e/e762/jp9h31efMA8rTwl++q7uztXu387MXstezL7ALtV+3H7U7u6e6V703wDvHU8Z7yZ/Ms9On0nvVI9ub2efcB+IH4+vhx+ej5Y/rl+nL7DPy0/Gz9Nv4R//3/+gAHAiMDTgSFBckGFghrCcYKIwx/DdgOKBBsEaASvxPEFKoVbxYMF38XwxfWF7MXWRfHFv0V+hS/E08SqRDSDssMmQpACMQFKgN4ALT95PoQ+D71efLG7zDtvep06Fzme+TU4mvhQ+Bd37veXd5D3mve196F33PgouEP47fkmeaz6AHrgu0y8A3zEfY4+X783v9QA9AGVgrYDU8RrxTvFwUb5x2LIOgi9ySwJg0oCCmdKcopjinnKNcnXyaEJEkitB/MHJgZIhZzEpMOjQpqBjYC+v2/+ZL1ffGJ7cHpLuba4szfDd2i2pHY3daK1ZrUDtTo0yXUx9TL1S/X8tgP24TdSeBb47LmRuoR7gryKPZl+rf+FgN6B9sLMRByFJgYmRxtIAskbCeFKlAtxC/ZMYoz0jSqNQ82/TVzNW407jL0MIIumytFKIUkYiDkGxYXAxK1DDsHoQH1+0b2ovAX67Xli+Cm2xTX4tIez9DLBMnBxg/F88Nxw4vDQcSRxXnH88n4zIDQgtTw2MDd4+JJ6OTtpPN4+VH/HAXLCk4QlRWUGj0fhSNjJ84qvy0xMB8yhzNnNL80jjTYM58y5zC3LhYsCymhJeIh2B2PGRQVchC3C+8GKAJv/c/4VvQO8ALsPejI5Kvh7t6X3KnaJ9kU2HDXOddu1wrYCNlk2hfcGt5k4PDitOWo6MTr/+5R8rL1G/mD/OT/NgN0BpgJmwx4DysSqxT2FgQZ0hpbHJ0dlx5IH7Ef1B+1H1Ufux7qHegcuRtiGukYURefFdcT/RETEB8OIQwdChUICwYABPcB8f/w/fb7B/ok+FH2j/Th8knxyu9l7h3t8uvm6vrpMOmJ6AXopOdo507nWeeH59jnTejl6KHpgOqB66Xs6+1S79vwhfJO9DT2N/hS+oL8xP4SAWgDwgUbCG0KtAzqDgsREBP1FLUWShivGeAa2BuUHBAdTB1DHfgcaByWG4IaLhmeF9QV1ROlEUoPywwvCn4HwAT9AUH/kvz6+YL3MvUP8yHxbO/z7bnsv+sH65DqV+pb6pfqCuuu637sdu2R7snvGvF98u7zaPXm9mT44PlV+8D8Hv5u/64A3gH9Ag0EDgUCBuoGyQeiCHUJRAoQC9sLowxpDSwO6Q6dD0cQ4hBrEdwRMhJpEn0SaRIpEroRGBFAEDAP5g1jDKcKtAiNBjYEtgEU/1f8h/mx9t3zGPFt7ufrkOlz55nlCOTJ4t/hT+Ec4UbhzeGx4u3jfuVf54np9uub7nHxbvSH97L65f0UATYEQAcoCuMMag+zEbkTdhXlFgUY0xhQGX0ZXhn2GEwYZxdPFgwVpxMoEpgQ/g5iDcoLPAq9CFEH+wW8BJYDiQKTAbQA6f8u/4H+3v1A/aT8Bfxg+7H69/kv+Vj4dPeE9on1iPSD83/ygPGL8Kbv1e4d7oTtD+3B7J7squzn7Fft++3U7uHvIfGU8jX0Avb29wz6PvyF/tkANQOPBeEHIgpLDFUOORDxEXgTxxTaFawWOheBF34XMRebFrsVlRQsE4QRow+NDUwL5ghkBtADMwGX/gT8g/kd99r0wfLZ8Cbvr+127H/ry+pb6i/qQ+qW6iPr5evX7PLtMe+N8ADyg/MS9af2PPjP+Vv73PxQ/rT/BwFJAnkDlgSiBZ0GhwdiCC8J7AmcCj0LzwtRDMEMHw1nDZgNrw2rDYoNTA3tDG8M0gsVCzkKPwkqCPoGsgVUBOQCZQHc/0v+ufwr+6X5LvjK9n71T/RB81rynPEL8avwfvCF8MLwNfHd8bfywfP29FH2zPdf+QT7tPxn/hUAugFOA8sELAZtB4kIfQlFCuAKTQuKC5kLewsyC8AKKApvCZcIpwehBowFagRBAxUC6QDD/6T+kP2L/Jb7tfro+TH5kPgH+JT3Off09sX2rPan9rf22fYP91X3q/cQ+IH4/viE+RH6pPo7+9X7b/wJ/aH9NP7D/kv/yv8+AKcAAwFRAZMByAHyARICKQI4AkECRAJEAkACOwI0AiwCJAIaAg4CAALvAdoBwQGiAX0BUQEdAeMAowBcABIAxf93/yr/4f6d/mH+L/4H/u394P3j/fb9Gv5Q/pj+8v5d/9n/YgD4AJgBPgLoApEDNgTUBGcF7AVgBsIGEAdIB2kHcwdmB0EHBQexBkcGyAU2BZME4QMjA1oCiAGuAM//6f4B/hb9LPxD+1/6gvms+OL3I/dy9tD1PvW+9FH09/Ox84LzbPNv847zy/Mn9KP0P/X69dP2yPfW+Pr5MPt0/ML9FP9nALgBAwNFBHwFpAa9B8QItwmVCloLBgyVDAUNUw19DYINXg0QDZgM9gssCzwKKQn3B6sGSgXaA2IC6ABz/wf+q/xk+zX6I/kx+GL3uPY19t31r/Wr9dP1JPac9jj39ffO+Lz5u/rD+8380v3M/rb/iABAAdoBUgKoAtkC5QLOApQCOAK+ASYBdACs/9D+4/3r/Oz76vrs+fb4D/g994b27vV79S/1D/Uc9Vn1xPVf9ij3Hfg7+X764/tk/f7+qABhAiEE5AWkB10JCgulDCgOkA/VEPQR6BKrEzgUixShFHcUChRaE2gSNRHEDxsOPQwxCv4HrAVBA8YARP7C+0n54vaT9GfyYvCO7vDsjutu6pPpAOm56L3oDOml6YfqrOsS7bLuiPCO8rz0DPd3+fT7fP4HAY4DCAZuCLgK3AzVDpoQJRJwE3cUNRWqFdMVsRVGFZUUoRNvEgQRaQ+iDbkLtAmdB3kFUwMwARr/Ff0o+1n5rvcq9tH0pfOp8t3xQfHW8JnwiPCh8OHwRPHG8WPyFvPa86r0gvVf9jz3F/jt+L75ifpN+wv8xPx6/S7+4v6Y/1EAEgHaAawChwNrBFgFSgZBBzcIKwkYCvgKyAuDDCUNqg0RDlYOeg57DlkOFg6wDSsNhgzEC+gK9QntCNUHsAaDBVEEIAPyAcoArP+Z/pH9mPys+876/vk9+Yr45/dS9872W/b59aj1aPU49Rj1BfUA9QX1FPUq9Ub1afWR9b/18/Uu9nL2v/YZ94H3+feC+B75zvmQ+mb7TvxG/U7+Yv+AAKYB0QL9AygFUAZyB4sInAmgCpcLfwxWDRkOyA5fD94PQhCKELQQwRCvEH0QKxC5DyYPcw6gDawMmgtqCh8Jugc/BrIEFQNtAcD/EP5l/ML6Lfms90T2+vTS89Hy/PFV8eLwpPCd8M7wNvHV8anyr/Pl9Ef20vd/+Ur7K/0c/xUBDgP/BOAGqQhQCtALIA07Dh0PwA8iEEAQGxCxDwYPGw70DJULBQpKCGsGcARhAkkAL/4b/Bb6KPhW9qn0I/PL8aPwr+/v7mbuFO777RnucO7/7sPvvPDm8UDzxfRy9kL4Mvo7/Fn+hAC4Au4EHQdACU8LQw0WD8AQPRKFE5UUaBX5FUUWSRYFFncVoBSCEx0SdhCSDnUMJgqtBxEFXQKb/9P8Efph9830YPIk8CTuZ+z06tLpBumR6HXosehC6SfqWevU7JDuhvCv8gL1dfcB+pz8Pf/ZAWgE4QY7CW8LdQ1ID+MQQxJmE0oU8BRZFYUVeRU3FcIUHhRQE1sSRBEPEMEOXg3qC2gK3QhKB7QFHQSGAvIAZP/c/Vv84/p0+Q74sfZf9Rb02PKl8X7wZO9a7mLtgOy36wvrgOoa6tzpyuno6Tnqv+p963XsqO0Y78XwrfLQ9Cv3vPl8/Gf/dAKdBdgIGgxYD4gSnRWMGEsbzx0OIP8hmyPcJLwlNiZJJvIlMSUIJHoiiyBAHqAbshh+FQ0SaA6YCqgGogKS/oD6ePaE8rDuBuuO51LkW+Gv3lfcV9q12HbXndYt1ifWjNZb15PYMtoy3JDeReFI5JPnG+vY7r7yxPbe+gL/JAM7BzwLHQ/UElkWoxmqHGgf1iHvI7AlFCcaKMIoDCn6KJEo0yfFJm0l0CPzIdwfjx0RG2gYmhWqEp8PfgxMCQ8GygKF/0P8Cvnf9cfyyO/n7CjqkOcj5eji5OAa35LdTtxW26zaVNpR2qTaTttN3KLdR9874Xfj9+W06Kbrxe4J8mn13PhZ/Nf/SwOxBv0JKg0wEAgTrRUXGEMaKxzMHSEfKSDgIEYhWSEbIYwgrB+AHgkdSxtMGQ8XmxT2ESYPMwwkCQIG1gKq/4X8c/l99q3zDPGi7nbsker36Kzns+YO5r7lwOUS5rLmmefC6CfqwOuG7W/vdPGM8631z/fq+fX76f2//3EB+gJWBIEFeQY8B8sHJghPCEoIGQjBB0cHsAYBBj8FcQSdA8gC+QE0AYEA5f9j/wD/vv6h/qn+2P4u/6j/RAABAdkBxgLEA8sE1gXdBtoHxAiXCUoK1wo6C20LbQs3C8kKIgpECTEI6gZ2BdgDGAI8AE7+UvxU+lv4cfae9OryXvEA8Nbu5+027cbsm+y07BPtte2Y7rrvFvGn8mj0UvZf+If6w/wL/1cBogPhBQ8IJQobDOsNkQ8IEUwSWRMuFMgUJxVMFTYV6BRlFLATzhLBEY4QOg/JDT0MnArmCCEHTQVvA4gBnv+x/cf75PkO+En2m/QJ85jxTPAr7zfudO3k7IjsYOxs7KvsHe2+7Y3uhu+l8OfxSPPD9FP28veb+Uj79PyY/jAAtwEpA4AEuAXOBr8HiQgqCaAJ6gkKCv8JzAl0CfoIYQiuB+YGDQYqBUIEWQN1ApkBywAMAGD/x/5E/tn9hv1M/Sz9Jf04/WP9p/0B/nD+8v6F/yUA0ACCATcC6gKXAzoEzgRPBbkFCQY9BlQGSwYkBt4FfQUCBXAEzAMYA1gCkAHDAPb/Kf9h/p794vww/If76fpV+sv5S/nU+Gf4Afij90v3+Paq9l/2F/bU9ZX1XPUp9QD14vTR9ND04vQH9UL1lfUB9of2Kffo98P4vPnQ+gD8Sf2p/h0ApAE4A9cEfQYmCM4JbwsGDYwO/Q9TEYoSmxOCFDoVvhULFh4W8hWJFeAU9xPSEnER2Q8ODhQM8wmvB1IF4AJjAOL9ZPvx+JL2TvQs8jLwZu7O7GvrQepR6Z7oJujr5+rnJOiW6D7pGeom62Hsx+1U7wXx1/LG9M/27vge+1v9oP/mASwEaQaZCLYKvAykDmwQDhKHE9UU9BXjFqAXKRh9GJwYhRg1GK0X7BbxFbwUTBOjEcAPpw1ZC9sIMQZhA3IAa/1T+jT3FfQA8f/tGuta6Mjla+NM4XDf392e3LLbINvu2h3bsNuq3Anezt/14X3kX+eU6hTu1vHN9e75K/51Ar8G+goVDwETsBYVGiIdzh8PIt0jNCUPJm4mUSa5JaskKyNAIfMeTBxWGRsWphIED0ALZweFA6j/2vsp+KH0S/Ez7mHr3uix5uDkb+Ng4rXhbuGI4QDi0eL142blHecS6Tzrk+0P8KjyVfUQ+NH6kf1HAO8CgAXzB0IKZwxbDhoQoBHrEvcTxRRVFacVvhWbFUEVsxT1EwkT8xG3EFcP2Q0/DI4Kygj4BhwFOwNaAX//rf3p+zn6ofgl98n1kvSC85zy4/FY8f3w0vDX8Arxa/H38azyhvOD9J310fYc+Hn55PpY/NP9Tv/FADQClQPmBCAGQAdCCCIJ3QlvCtcKFAslCwoLxgpZCsgJEwlACFMHTwY5BRcE7QK/AZIAbP9Q/kL9SPxk+5v68Pll+fz4t/iX+Jv4wvgL+XT5+fmX+kr7DPzY/Kn9ev5G/wcAuQBYAd8BTAKdAs8C4wLYArACbAIOApkBEQF5ANb/Kv95/sf9GP1v/M77Ofu0+kD64PmW+WX5TflR+XL5r/kK+oL6FvvE+4r8Zf1R/kv/TQBWAV4CYgNcBEgFIgbjBokHDwhyCLAIxwi3CIAIIgihB/8GPgZkBXQEcwNmAlMBPgAw/yr+NP1U/I375Ppd+vn5uvmf+ar51/kl+pL6Gfu2+2f8Jv3v/b3+jP9VABYByAFnAu8CWwOpA9YD4QPKA5ADNQO7AiQCdQGwANv/+v4S/ij9Q/xn+5r64Pk++bf4T/gG+N732Pfz9y74iPgA+ZX5RfoP+/D76Pzz/RD/OgBwAa4C8AMxBWwGnQe+CMkJugqMCzsMwgwhDVQNXA06De0MegzhCygLUgpjCWEITwcxBg4F5wPAAp4BggBw/2r+cv2M/Ln7/PpW+sr5WPkB+cT4ovia+Kr4z/gJ+VT5rvkT+oD68vpn+9v7Tfy8/Cb9jP3t/Ur+pP77/lD/pv/7/1IArAALAW4B1wFFArgCMAOsAyoEqgQqBagFIQaVBgAHYQe1B/sHMQhTCF8IVAgvCO8HkwcaB4QG0gUFBR4EHwMLAuQAr/9s/h/9zft5+ib52veY9mb1SPRE817ym/H+8I3wSPAz8E/wnfAb8crxp/Kw8+L0O/a290/5A/vL/KP+gwBoAkoEJAbuB6MJPAu1DAgOMA8rEPUQixHtERoSERLVEWgRyxADEBQPAg7QDIQLIQqsCCgHmQUEBGsC1ABB/7b9NfzE+mP5F/ji9sX1w/Te8xXzavLe8XHxIfHw8N3w5vAM8U7xq/Ej8rfyZfMs9A31BvYU9zj4bfmz+gj8Z/3Q/j4AsgEmA5kECAZwB80IHgpdC4gMmg2RDmkPHRCrEBARSRFUETIR4xBmEL8P7g75DeIMrgtgCv4IjAcPBooEAgN7Afr/f/4R/bL7Zfot+Qz4BfcZ9kj1lfQA9InzMPP28tvy3fL98jjzjvP984H0GvXF9X/2R/ca+Pn44fnS+sz7z/za/e3+BwAqAVMCggO2BO0FJQddCJEJwQroCwYNFg4WDwIQ1hCQESoSohLzEhsTGBPmEoQS8xExET8QHw/SDVsMvQr8CB0HJQUaAwMB5v7K/Lb6r/i+9uf0MfOg8Tjw/u727SLthewh7PnrDOxc7Ofsqu2j7s7vJfGj8kT0//XQ97D5mPuC/Wj/RAERA8kEZwbmB0QJewqJC2wMIw2tDQkOOA47DhMOwg1LDa8M8gsXCyIKFgn3B8kGkQVSBBED0gGZAGv/SP41/TX8R/tv+q35Afls+O33g/cw9/H2xvau9qj2tPbS9gH3QveU9/f3bPjy+Ij5Lvrj+qP7b/xD/Rz+9/7S/6kAewFGAgUDugNgBPgEfwX1BVkGqQblBgwHHAcVB/YGvwZvBgcGiAX0BEwElAPPAgACKwFUAID/sP7o/Sz9ffzg+1b74fqC+jv6Dfr4+fz5GfpP+p76A/t++w/8svxo/S3+AP/d/8IArQGZAoQDawRKBSAG6QajB00I4whlCc8JHwpUCmkKXgowCt0JZQnGCAEIGAcNBuIEmwM7AsoAS//E/Tz8ufpA+dn3iPZU9UL0VvOV8gTypfF78Ynxz/FO8gXz8vMT9WL23fd9+Tz7FP39/u4A4ALLBKUGZggFCnwLwwzWDbAOTg+vD9EPtw9hD9IODw4bDfsLtApNCcsHNAaPBOMCNQGM/+39Xvzj+oL5P/gd9x/2RvWW9A30rvN382fzfPO08w30hPQV9b31d/ZC9xf49PjU+bT6kftn/DP98/2m/kr/3f9eAM8ALgF7AbgB5QEEAhcCIAIhAhwCFAILAgQCAQIEAg8CJQJFAnECqgLvAkEDngMHBHgE8QRvBfAFcAbtBmMH0AcwCH8IuwjhCO8I4gi7CHcIFgiaBwIHUAaGBaYEtAOyAqMBiwBu/0/+MP0X/Af7AvoN+Sn4Wveh9gH2fPUS9cb0l/SG9JP0vfQD9WT13/Vy9hv31/el+IT5cPpo+2v8dv2H/p7/tgDPAeYC+QMGBQgG/wboB8AIhQk3CtMKWQvJCyIMZgyVDK8MtQyoDIcMUgwIDKkLMwumCgAKQAloCHYHagZHBQ4EwAJiAfb/fv4A/YD7AvqL+B73wfV39ELzJ/In8UXwgu/h7mLuBu7Q7cHt2u0c7oruI+/q793w/vFL88P0ZfYv+B36K/xV/pUA6AJGBagHCApeDKIOzRDYEroUbBbnFyUZIBrUGj0bWBsjG50axhmeGCgXZRVZEwgRdw6uC7MIjwVKAvL+jvsr+NX0l/F87pHr3uhu5kjkdOL24NTfD9+p3qPe+t6u37vgG+LL48Pl/udz6hvt7u/j8vH1Efk4/F3/dwJ/BWoIMgvODTkQbRJlFB4WlBfIGLYZXxrEGuQawhpeGrsZ3BjFF3kW/BRUE4URlA+HDWILLAnpBp8EUgIHAMX9j/tq+Vv3Z/WU8+XxX/AG793t6Owq7KLrU+s861zrsus67PLs1u3j7hTwZPHP8k/04PV89yD5xvpq/An+n/8nAZ8CBgRWBZAGsAe1CJ8JbgohC7kLNwycDOgMHg0/DU0NSQ02DRUN5wytDGkMGQzAC1sL6wpwCucJUAmrCPYHMAdaBnQFfQR2A2ECPgEQANn+mf1T/An7vvlz+Cz36vWx9ILzYvJS8VbwcO+k7vTtZO307Knsg+yF7K/sBO2E7S/uBe8H8DTxivIJ9Kz1cvdW+VP7Y/2B/6QBxgPhBesH3gm0C2YN8A5MEHgRcBIzE78TFBQyFBgUyhNHE5QSsRGkEG8PFw6gDA4LZwmxB/AFKwRnAqoA/P5f/dr7cvop+QT4BPcr9nj17fSG9EP0IPQb9DH0X/Sg9PL0UvW99TD2qfYl96L3H/iZ+BD5hPnz+V36xfop+4378PtW/L/8Lf2i/R7+ov4v/8T/YQAGAbIBYgIXA84DhgQ9BfAFnwZIB+cHfAgECX0J5Qk5CnYKmwqlCpMKZAoXCqsJIgl8CLwH5Ab2BfUE5APGAp8BcQBB/xD+4fy3+5P6ePln+GT3b/aL9bn0/PNW88jyVPL78cDxo/Gm8cnxDPJu8vHykfNP9Cn1G/Yl90P4cvmx+vz7Uf2t/g0AbwHRAjAEiAXZBh8IWAmCCpkLnQyJDV0OFg+zDzMQlRDYEPwQABHlEKsQURDZD0MPkA7CDdoM2gvECpsJYAgWB8AFYQT6Ao4BIACz/kf93/t9+iX51/eW9mb1R/Q980vyc/G28Bjwme887wHv6O7x7h3vae/W72DwB/HJ8aTyl/Of9Lz16/Yr+Hv52PpB/LT9Lv+rACwCrQMrBaIGEQh1CckKDAw7DVEOTQ8rEOkQgxH3EUMSZBJaEiMSvxEvEXMQjQ99DkcN7gtzCtoIJwddBYADkwGb/5r9lvuT+Zb3pPXD8/nxS/DB7l/tLewv62rq4+mc6Znp2ule6ifrMex67f/uvPCs8sr0EPd4+fr7j/4uAc8Dawb2CGoLuw3jD9gRkhMLFTwWIRe2F/gX5heBF8kWwxVxFNsSBhH7DsAMYAriB1IFuAIdAIz9DPun+GP2SPRc8qXwJ+/m7eTsI+yj62TrZOui6xvszOyw7cXuA/Bo8e3yjfRB9gT40fmg+239Mf/mAIgCEgR+BckG8AfuCMMJbArpCjkLXQtVCyQLywpNCq4J7wgWCCYHJQYWBf4D4QLEAasAm/+U/pv9tPzh+yX7gvr6+Y/5Q/kX+Qv5H/lT+ab5F/qk+kr7B/zX/Lj9pv6c/5cAlQGQAoUDcAROBRsG1gZ7BwkIfgjaCBwJQwlOCT8JFAnOCG0I8gdeB7EG7QUTBScELAMjAhIB+//i/sr9t/yt+7D6xPnq+Cb4e/fr9nj2JPbx9d717fUe9nH25fZ59yz4+/jk+eT6+Psc/Uv+gv+5AO8BHQM+BE8FSQYqB+0HkAgRCWwJogmzCZ0JYwkFCYcI6QcvB1wGcgV2BGoDUgIxAQ0A6P7H/az8nfud+q/51vgU+G334PZv9hr24vXG9cb14PUU9mD2xPY998z3bvgi+eb5uvqZ+4P8df1r/mL/VgBEASkCAAPGA3gEEQWRBfUFPAZkBm4GWgYoBtkFcAXvBFkEsQP7AjwCeAG0APf/RP+h/hH+m/1B/Qb97Pz2/CP9dP3o/X3+Mf8AAOYA4QHqAv4DFgUuBkEHSQhDCSkK9wqpCzsMqgzyDBANAw3IDF4MxAv7CgQK4giWByUGkwTlAiABTP9s/Yn7qvnV9xL2aPTe8nnxQPA572fuze1w7U/tbO3H7V3uLu838HTx4vJ89D72Ivgj+jv8Y/6UAMcC9QQWByIJEQvcDH0O7A8kESAS3BJVE4oTeBMgE4QSpRGHECwPmw3YC+oJ2AeqBWcDGQHH/nn8OPoN+P31EvRQ8r3wXu827kjtluwh7Ojr6+so7J7sSe0m7jPvbPDM8U7z8PSq9nr4WfpD/DP+IgAOAvIDyAWMBzwJ0gpNDKkN4w76D+sQtRFVEssSFRMyEyMT5hJ9EucRJxE9EC0P+g2nDDgLswkaCHUGxwQWA2gBwf8k/pf8Hfu5+W74Pfco9jD1VvSY8/jydfIN8sDxjfFz8XHxhvGw8fDxRPKs8ifztfNU9Ab1yPWb9n73b/ht+Xj6jPuo/Mn97f4OAC0BRgJVA1kETwU2BgwHzgd+CBgJngkNCmUKpgrPCuAK2Qq6CoQKNwrVCWAJ2ghFCKQH+gZIBpIF2QQgBGcDsAL8AUoBnQDz/0z/qP4H/mn9zvw4/Kb7GvuW+hv6qvlH+fH4qvh1+FH4QPhC+Fj4gPi7+Aj5Z/nV+VP63/p5+x/80PyL/VD+Hv/z/80ArAGOAnIDVAQyBQsG3AahB1kIAgmXCRgKggrSCgkLIwsiCwQLygp0CgMKeAnUCBoISgdmBnEFbQRbAz4CGQHt/7z+if1W/Cb7/Pnb+MX3vvbJ9ej0HvRu89vyZvIT8uLx1fHt8SzykfId89DzqPSm9cb2CPho+eT6ePwh/tr/ngFpAzYF/wa/CHAKDAyPDfQONhBREUESAhORE+0TExQCFLkTOBOAEpMRchAhD6MN/Qs0Ck0ITwY+BCICAADh/cj7vfnG9+j1K/SS8iTx4+/V7vztWu3x7MLszuwU7ZLtSe4z70/wmfEL86H0VPYf+Pz55fvT/cH/qAGEA1AFBQehCB4KeAuuDLsNnQ5TD9sPNRBhEF4QLRDQD0kPmQ7EDcsMsgt8CiwJxgdOBscENgOeAQQAbf7c/Fb73/l7+DD3//Xt9P7zM/OP8hXyxfGh8arx3vE/8sryf/Nc9F71gvbG9yb5nvoq/MT9aP8QAbgCWQTvBXIH3wgvCl8LaQxKDQAOiA7gDggP/w7GDl4Oyg0MDSgMIgv/CcUIeQchBsMEZQMMAr8Ag/9c/k39XPyK+9r6TPrh+Zj5cflp+YD5s/n++WH61vpc++/7i/wt/dP9eP4Z/7T/RQDMAEUBrwEJAlICiQKvAsMCxQK2ApcCaQIsAuMBjwEyAc4AYwD2/4b/Ff+l/jf+z/1s/RD9vvx1/Dj8CPzm+9L7zfva+/j7J/xp/Lz8If2V/Rn+qf5F/+n/kgBAAfABnwJMA/QDlgQyBcUFUAbQBkUHrgcJCFYIkgi8CNII0wi9CI4IRgjkB2gH0QYiBlsFfgSPA5EChwF1AF//Sf43/Sz8Lfs9+l/5lvjk90v3zPZp9iL2+PXr9fz1KfZz9tn2Wffz96P4Z/k++iP7E/wM/Qr+Cf8GAAAB8wHdAr0DjwRSBQUGpQYxB6kHCghUCIcIowipCJgIdAg9CPQHnQc5B8oGUQbRBUsFwAQzBKQDFQOHAvsBcgHsAGoA7f90///+j/4i/rr9VP3w/I/8MPzT+3f7HfvF+m36GPrE+XL5I/nX+I/4TPgP+Nv3sfeT94T3hfeX97339vdF+Kn4Ivmv+VD6AvvE+5X8cf1X/kP/MwAnARsCDQP8A+UEyQWkBnYHPQj3CKMJPgrICj4LnQvmCxYMLAwoDAgMzQt3CwcLfArZCR8JUAhsB3UGbgVYBDUDBwLQAJT/Uv4P/c37jvpW+Sf4BPfw9ez0/PMh817ytPEm8bXwY/Az8CbwPvB88OHwb/Ek8gHzBfQu9Xn25Pdt+Q77xvyO/mMAQAIhBP4F0weZCUsL4gxYDqgPyxC9EXoS/BJCE0kTDxOVEtsR4xCvD0IOogzSCtkIuwaABC4Czv9l/fv6mfhG9gn06vHu7x3ue+wP69zp5ugv6Lrnh+eX5+jne+hM6VjqnOsT7brui/CB8pb0xPYF+VP7qP3+/08ClgTNBvAI+grnDLMOWxDaES8TVRRLFQ0WmxbyFhMX/BauFioWchWHFGwTIxKwEBcPWw1/C4kJfQdeBTID/QDG/pH8Y/pC+DX2QPRp8rPwJe/A7YjsgOup6gTqkelQ6UDpYemx6S3q0+qh65Tsp+3Z7iTwhvH68n70DPaj9z752/p3/BD+pP8uAbECKQSVBfMGQwiCCbEKzQvVDMgNow5lDwsQkxD8EEMRZRFhETcR4xBmEMAP8Q75DdoMlQssCqII+gY2BVoDawFt/2X9WPtM+Uf3UPVt86Xx/++A7i7tDewk63TqAerM6djpJOqv6nnrf+y+7TPv2/Cw8q/00fYQ+Wj70v1FAL4CNAWfB/gJOAxVDkoQDhKcE+4U/hXKFk4Xihd8FyYXiRapFYoUMROiEeQP/Q30C88JlQdNBf4CrQBi/iH88fnX99j1+vNA8q/wSu8V7hHtQuyn60PrFesd61rryutr7DrtNO5W75rw/vF98xL1uPZr+Cf65/uo/WT/GAHBAlwE4wVUB6wI5wkDC/wL0QyBDQkOaQ6iDrIOmw5eDvsNdQ3MDAMMHQsbCgEJ0QePBj4F4gN9AhQBrP9G/uf8k/tO+hz5APj99hb2TvWm9CD0vfN982HzZ/OQ89nzQvTJ9Gv1Jvb49t331PjZ+ej6APwc/Tr+Vv9rAHoBfQJzA1cEKQXmBYsGGQeMB+YHJAhICFEIQAgWCNYHfwcVB5kGDwZ4BdkEMwSKA+MCPgKgAQwBgwAHAJz/Qf/3/sD+mv6G/oL+jf6l/sj+9P4m/17/mP/S/woAPwBuAJQAsQDBAMIAtACVAGQAIADK/2L/6P5e/sb9I/14/Mj7Fvtm+rz5G/mI+AX4l/c+9//22/bT9un2Hfdv9933aPgN+cz5ofqL+4b8kf2o/sn/7wAaAkUDbQSQBakGtQexCJoJbAomC8MLQQygDNsM9AzpDLoMaQz1C2ILsAriCfwI/wfvBs8FogRrAy4C7gCv/3L+PP0P/O/63vne+PL3HPde9rj1LPW59GH0I/T/8/XzAvQo9GX0t/Qe9Zn1JfbC9m/3KPjt+Lz5k/py+1f8Qv0w/iL/FQAKAf8B8wLlA9IEuQWZBm8HOwj7CK4JUwrqCnEL5wtMDJ8M3gwIDR0NGw0BDc0MfwwVDI8L6woqCkoJTQgyB/sFqQQ/A74BKgCI/tr8Jftu+br3EfZ29PLyifFC8CPvMe5x7efsluyC7KvsE+267aDuw+8h8bbyf/R39pj43Po7/a3/KgKrBCcHlAnsCyUONxAcEs0TRBV6Fm0XFxh2GIgYThjIF/cW4BWEFOsSGREWD+cMlgoqCKoFHwORAAj+i/sg+dD2oPSX8rnwDe+V7VbsU+uO6gnqxenD6QLqgupA6zvsb+3Z7nTwO/Ip9Dj2Yfie+uf8N/+FAc4DCQYzCEMKNwwIDrMPMxGFEqQTjxRCFbwV+xX/FcgVVRWpFMYTrRJhEecPQQ51DIgKfghdBisE7QGr/2r9L/sC+en26vQJ80vxtu9O7hXtD+xA66jqTOoq6kXqneox6wHsCu1L7sDvZfE28y31RPd2+bz7EP5pAMQCFwVcB4wJoQuTDV4P+xBkEpYTjBRDFbkV7BXcFYsV+hQtFCYT6hF/EOkOLg1UC2EJWwdIBS8DFgEF/wD9Dvs2+X336PV89D7zMfJX8bLwRfAP8BHwSfC28FXxJPIe8z/0gvXi9lj44Plx+wf9nP4nAKYBEgNnBKEFvAa2B4wIPQnJCTAKcgqRCo4KbAouCtYJaAnmCFMItAcLB1sGpwXyBEAEkgPrAk4CuwE0AboATADt/5j/T/8O/9b+o/50/kb+F/7m/bD9dv01/e78oPxM/PH7kvsw+8z6avoL+rL5Y/kg+ev4yPi3+Lv41fgF+Uv5p/kY+p76OPvk+6D8a/1D/iT/DAD6AOsB2wLIA68EjQVhBikH4geLCCUJrQkkCokK3AodC0wLZwtxC2gLTgsiC+UKmQo+CtUJYAnfCFQIwQclB4IG2gUsBXsExgMOA1QCmAHbAB8AZP+q/vP9Pv2M/N/7NvuS+vX5XfnM+EL4v/dF99P2a/YN9rn1cPU09QT14vTP9Mz02vT69C31dfXS9Ub20fZ19zL4B/n0+fr6F/xK/ZL+7P9XAdACUwTeBWsH+Ah/CvwLaw3FDgYQKhEqEgMTsRMvFHoUjxRtFBAUehOpEp8RXRDnDj8NagtuCU8HEwXCAmEA+f2P+yr50/aQ9GjyYvCD7tLsU+sM6gHpNeir52XnZuet5zroDekk6nvrD+3c7tzwCvNe9dL3Xfr4/Jv/PQLXBGEH0wkmDFUOWxAxEtQTQRV0FmsXJRihGN4Y3BibGB0YYhdtFj8V3BNHEoIQkw5+DEcK9AeJBQ0DhQD4/Wv75fhs9gj0v/GY75jtx+sq6sXon+e65hrmweWx5erlbeY450jomuks6/js+e4q8YTzAfaZ+Ef7Af7BAIADNgbbCGkL1w0fEDoSIhTRFUEXbxhWGfMZRRpKGgMacRmXGHcXFxZ8FKsSqxCDDjsM2glnB+sEbAL1/4n9Mfv0+Nf24fQW83vxE/Di7uvtLu2s7GfsXOyL7PLsj+1e7lvvgvDP8TzzxPRg9gv4v/l3+yv92P54AAgCgwPnBDEGXgduCF4JLwreCm0L2QskDEwMUww4DPwLoAslC40K2QkLCSYILAcfBgMF2QOlAmoBKwDt/rH9e/xO+y76Hfkf+Db3Zvaw9Rj1oPRK9Bj0C/Ql9GX0zvRd9RL27Pbn9wH5NvqB+938Rv62/ycBlAL3A0oFhwaqB6wIigk+CsUKHQtDCzcL+QqMCvIJLglFCDwHGAbfBJcDRgLyAKL/Wv4g/fv77vr/+TL5ivgJ+LL3hfeC96f38vdh+O74lflS+h779fvQ/Kz9gv5O/wwAuABQAdABNgKAAq8CwAK2ApACUAL5AYwBDgGBAOv/Tv+v/hP+fv31/Hv8FPzD+4r7bftt+4r7xPsc/JH8IP3J/Yj+W/89AC8BKQIqAywEKwUiBg4H6QevCFwJ7AlaCqUKyQrECpYKPgq8CRMJRAhRBz8GEQXMA3QCDgGf/yz+ufxK++b5j/hK9xz2B/UP9DfzgvLz8YzxT/E88VXxmvEL8qfya/NX9Gf1mPbm9035xvpO/N/9c/8DAY0CCQR0BcgGAggfCRsK9AqoCzUMmwzYDOwM2AycDDoMswsKC0IKXAleCEoHJQbzBLcDdwI3Afr/xf6Z/Xv8bvt0+o75vvgF+GT32fZl9gf2vfWH9WT1U/VS9WL1gfWv9e31OfaU9v/2ePcB+Jj4Pvnx+bD6fPtS/DH9GP4G//n/7gDnAd8C1QPHBLEFkwZpBzAI5giICRMKhQrbChMLKwsiC/YKpwo1CqEJ7AgYCCkHIgYGBdsDpAJnASgA7f65/ZD8d/ty+oT5svj992j39Pal9nn2cfaN9sr2KPej9zn45vim+XX6Tvss/Az95/27/oL/OgDfAHAB6gFLApQCwgLYAtQCuQKJAkUC7wGKARkBnwAfAJ3/Gv+c/iT+t/1X/Qb9yPye/Iv8j/yr/OD8LP2R/Qv+mf45/+j/ogBmAS4C9gK6A3YEJQXEBU8GwQYZB1MHbwdqB0QH/AaUBg0GZwWkBMgD1QLNAbUAkf9j/jP9A/zb+r35sPi599r2GfZ49fv0pPR19G30jvTY9Ej13vWY9nP3bPh/+an65fsv/YH+1v8pAXUCtQPjBPsF+AbWB5EIKAmYCd8J/wn2CccJcwn8CGYIswfoBgkGGwUgBB8DHAIcASIANP9V/on90vw0/LD7SPv9+s76u/rD+uX6H/tu+9H7Q/zD/E393/10/gv/n/8tALQAMAGgAQACTgKJAq4CvQK1ApUCXQIOAqgBLQGeAP//UP+W/tT9Dv1H/IP7x/oV+nL54Phk+P/3tPeF93T3g/ez9wP4dfgH+bn5iPp0+3j8kv2//vn/OwGDAssDDQVFBm4Hgwh+CV0KHAu3CysMdgyXDI0MVwz3C24LvArlCesI0geeBlEF8gOEAg0Bkv8Y/qT8O/vk+aH4d/dp9nr1rfQE9H7zHvPk8s7y3fIQ82Xz3PNx9CX18/Xb9tv37vgT+kj7iPzS/SL/dADGARUDXQSbBcwG7Qf7CPMJ0gqXC0AMygw1DYANqg2zDZsNYg0JDZEM+gtGC3YKiwmICG0HPAb5BKQDQgLVAGL/6v1y/P76k/k1+On2sfWT9JHzrvLv8VTx3/CT8G7wcfCb8OzwYvH88bbykPOF9JX1vPb390P5n/oF/HX96f5eANIBQQOmBP8FRwd7CJkJnQqEC00M9Qx8DeANIQ5ADjwOFw7RDW0N7QxSDJ4L1Ar2CQcJCAj9BucFyQSkA3oCTgEhAPX+zP2m/If7b/pi+WD4bfeJ9rj1+/RU9MXzT/P18rfylvKT8q7y5/I/87bzS/T99M31uPa/9974Ffph+7/8LP6k/yQBqgIvBLEFKgeWCPIJNwtjDHINXw4nD8kPQBCMEKwQnhBiEPoPZg+oDsINtwyKCz4K1whZB8gFKAR9As0AHP9u/cf7Lfqj+C/31fWX9HrzgfKt8QLxf/An8Pnv9e8b8Gnw3/B68TjyGPMW9C/1Yvaq9wX5bfrh+1v92f5VAM0BPQOgBPUFNgdiCHQJawpDC/sLkAwCDU8Ndw16DVoNFg2wDCsMiQvNCvgJEAkWCA0H+gXfBL8DngJ9AWAATP8//j79Svxn+5T61Pkp+ZL4EPil90/3D/fk9s72zfbe9gL3OPd/99b3Pfiy+Db5x/ll+g77wvuA/Ej9Fv7r/sT/ngB6AVUCLAP+A8gEiAU8BuMGegcACHMI0wgeCVMJcwl8CW8JTAkUCcYIZQjwB2oH1QYwBn8FwgT8Ay4DWgKDAakA0P/4/iP+VP2M/M77G/t0+tz5Vfne+Hz4Lfj099H3xPfP9/D3KPh1+Nf4TPnS+Wn6Dfu9+3f8Of0A/sv+lv9fACQB4wGaAkQD4gNvBOwEVQWrBesFFgYrBisGFgbsBbEFZAUJBaEELgSzAzIDrQIoAqMBIAGiACoAuv9R//L+nP5S/hP+3/23/Zr9if2D/Yj9l/2v/dD99/0l/lf+jf7F/v7+OP9w/6f/2/8MADoAZgCOALMA1QD1ABMBLgFIAWEBeQGQAaYBvAHSAeYB+QELAhsCKAIyAjgCOgI2Ai0CHQIHAukBxAGZAWYBLgHxALAAbAAoAOX/o/9l/yz/+v7P/q7+lv6J/ob+jv6h/r3+5P4T/0n/h//K/xAAWgCkAO4ANgF7AbsB9QEoAlICdAKMApoCnwKZAooCcAJOAiIC7wG0AXMBKwHfAI8APADp/5T/Qf/w/qL+Wv4Y/t39q/2C/WP9T/1G/Un9V/1x/Zb9xv0A/kT+kP7l/j//n/8CAGkA0AA4AZ0BAAJeArcCCgNVA5cD0QMBBCcEQwRUBFoEVwRIBDAEDgTjA68DcgMuA+MCkgI7At8BgAEdAbcATwDn/3z/Ef+m/jz+0/1t/Qn9qvxP/Pv7rvtp+y37+/rT+rj6p/qj+qz6wPrh+g77R/uM+9z7OPyd/A39hf0G/o7+G/+t/0EA2ABvAQUClwIjA6kDJgSYBAAFWgWmBeMFEQYwBj0GOwYpBgcG1QWUBUQF5wR9BAYEhAP4AmQCyQEpAYUA4f89/5v+/v1o/dn8Vfzc+2/7EPvA+n/6T/ov+iD6I/o2+lv6kfrX+i37kPsC/H78Bf2V/Sv+xv5j/wAAnAA1AcgBVALWAk0DtgMSBF4EmgTFBN4E5QTaBL4EkQRUBAcErQNGA9UCXALcAVgB0gBNAMz/T//a/m3+Cv6z/Wj9Kv34/NT8vfyz/LT8wfzY/Pj8If1R/Yf9wv0B/kL+g/7F/gX/Qv98/7H/4v8LADAATwBoAHwAigCTAJcAmACXAJIAjQCHAIAAewB3AHQAdAB2AHoAgQCKAJUAogCvAL0AzADZAOYA8QD5AP8AAQEAAfsA8gDmANcAxACvAJcAfwBlAEwAMwAbAAQA8f/g/9H/xf+7/7X/sP+u/67/r/+y/7b/u//A/8X/yv/O/9L/1f/W/9b/1P/R/83/xv++/7X/qv+d/5D/gf9x/2H/UP9A/zD/If8T/wb//P71/vH+7/7y/vj+Af8O/x//M/9K/2P/f/+d/7z/3P/8/xsAOwBaAHgAlACuAMYA3ADvAP8ADQEYASABJQEnAScBJAEeARcBDgECAfUA5gDXAMYAtQCjAJEAfwBtAFwASgA5ACgAFgAEAPP/3//L/7X/nv+G/2z/UP80/xb/9/7Y/rn+mv58/l/+RP4r/hX+A/72/e396f3r/fP9Af4V/i7+Tv5z/p3+zP7//jb/cP+t/+3/LgBwALMA9gA4AXgBtgHwASYCVgKAAqMCvwLSAtwC3QLVAsQCqgKHAlwCKQLuAawBZAEXAcQAbgATALj/Wv/7/p3+QP7m/ZD9Pv3y/K38cPw7/BD87/vZ+877z/vc+/X7GvxL/Ij8z/wh/X394f1N/sD+N/+y/y8ArQAqAaUBHAKOAvgCWgOyA/8DQAR0BJoEsgS8BLcEpASEBFYEGwTWA4UDLAPKAmIC9AGDAQ8BmgAlALP/RP/Z/nP+Ff6+/XD9LP3x/ML8nfyD/HP8b/x1/IT8nfy+/Of8F/1M/Yb9xP0F/kn+jf7S/hb/Wf+b/9r/FgBPAIUAtwDlAA8BNQFXAXQBjQGhAbIBvgHGAckByQHFAbwBsAGgAY0BdgFcAT8BIAH+ANsAtgCPAGgAQAAXAPD/yP+g/3r/Vf8x/w//7/7S/rj+of6N/nz+cP5o/mT+ZP5o/nD+ff6N/qD+t/7Q/u3+C/8r/0z/b/+S/7X/2f/8/x4AQABgAH8AnAC3ANAA5gD5AAoBFwEhASgBLAEsASoBJAEbARABAwHzAOIAzwC7AKcAkgB9AGgAVABAAC4AHAALAP3/8P/j/9j/z//G/7//uf+1/7H/rv+r/6r/qP+n/6b/pv+l/6T/ov+h/57/m/+Y/5P/jv+I/4H/ev9z/2v/ZP9c/1X/T/9J/0X/Qv9A/0D/Q/9H/07/V/9i/3D/gP+T/6f/vv/X//H/DAApAEYAYwCAAJwAtwDQAOcA/AAOAR4BKgEzATkBOwE6ATUBLQEhARIBAAHqANIAtgCYAHgAVwA0ABAA7v/K/6f/hf9m/0j/Lf8V/wD/7v7g/tb+0P7O/tD+1f7e/uv++/4N/yL/Ov9U/2//i/+o/8X/4/8AABsANgBQAGkAgACUAKYAtgDDAM4A1wDcAOAA4QDgANwA1wDQAMgAvgCyAKUAmACJAHoAagBaAEoAOgAqABoACgD8/+7/4P/T/8f/vP+y/6n/oP+Z/5L/jf+I/4X/gv+A/4D/gP+B/4P/hv+K/47/k/+Z/5//pv+s/7T/u//C/8r/0f/Z/+H/6P/w//j///8GAA0AFQAcACMAKgAwADYAOwBAAEQARwBJAEsASwBLAEoASQBGAEQAQQA9ADkANgAyAC4AKwAnACQAIQAfAB0AGgAYABcAFQATABIAEAAOAAwACgAIAAUAAgAAAP3/+f/1//H/7f/o/+T/4P/b/9f/0//P/8z/yf/G/8T/w//C/8L/wv/D/8X/yP/K/87/0v/W/9r/3//k/+n/7v/z//j//f8AAAUACgAOABIAFgAaAB0AIQAkACcAKgAtAC8AMgA0ADcAOQA6ADwAPQA+AD8APwA/AD4APQA7ADkANgAzAC8AKgAlACAAGgATAA0ABQD///f/8P/o/+D/2f/R/8v/xP++/7n/tP+w/63/q/+p/6n/qf+q/6z/sP+0/7j/vv/E/8v/0//b/+P/7P/1//7/BgAPABgAIQApADEAOAA+AEQASQBNAFAAUgBTAFMAUgBQAE0ASQBFAD8AOgAzAC0AJgAeABcAEAAIAAEA/P/1//D/6v/m/+L/3//c/9r/2f/Z/9n/2v/b/93/3//h/+T/5//p/+z/7//x//P/9f/3//j/+P/5//n/+f/4//f/9v/1//P/8v/w/+//7v/t/+z/7P/s/+z/7f/u//D/8v/0//f/+//+/wIABgALABAAFAAaAB8AIwAoAC0AMQA1ADgAOwA9AD4APwA/AD4APQA7ADgANAAwACsAJgAgABkAEgALAAQA/f/2/+7/5//g/9n/0//N/8j/xP/A/73/u/+5/7n/uf+6/7z/v//C/8f/y//Q/9b/3P/j/+n/8P/3//7/AwAKABAAFgAcACEAJgAqAC4AMQAzADUANgA3ADcANgA1ADMAMQAvACwAKAAlACEAHQAZABUAEAAMAAgABAAAAP3/+f/2//P/8P/u/+v/6f/o/+b/5f/k/+T/5P/k/+T/5P/l/+b/5//o/+n/6//s/+7/7//x//P/9P/2//j/+f/7//3//v8AAAAAAgADAAQABgAHAAgACQAKAAsACwAMAA0ADQAOAA4ADgAOAA4ADgANAA0ADAAMAAsACgAJAAgABwAGAAUABAADAAIAAQAAAAAA///+//3//P/7//v/+v/6//r/+f/5//n/+f/5//n/+v/6//r/+//7//z//P/9//3//v/+//////8AAAAAAAAAAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  cemento_mesa_c: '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ygDBALYAqgCdAI4AfwBwAF8ATwA/AC4AHgAOAAAA8f/j/9b/yv++/7T/qv+i/5r/lP+P/4r/h/+F/4P/g/+E/4X/h/+L/4//k/+Y/57/pP+r/7H/uP+//8b/zf/U/9z/4//q//H/+P///wUADAATABoAIAAnAC0AMgA3ADsAPwBCAEUARwBIAEgASABHAEYARABCAEAAPQA6ADgANQAyAC8ALQAqACgAJQAjACEAHgAcABkAFwAUABEADgAKAAcAAwAAAPz/9//z/+//6//m/+L/3v/b/9f/0//Q/87/y//J/8j/x//G/8b/x//I/8n/y//O/9H/1P/X/9v/3//j/+f/6//v//P/9//7//7/AQAFAAkADAAQABMAFgAZAB0AIAAjACYAKQAsAC8AMgA0ADcAOQA7AD0APgA/AEAAQAA/AD4APQA6ADgANAAwACsAJgAgABkAEgALAAMA/P/0/+z/5P/d/9X/zv/H/8H/vP+3/7P/sP+u/6z/rP+s/63/r/+y/7b/uv/A/8b/zP/T/9v/4//r//T//f8EAA0AFQAeACUALAAzADkAPgBCAEYASABKAEoASgBJAEcARABAADwANwAxACsAJQAeABcAEAAKAAMA/v/4//L/7f/o/+T/4f/f/93/3P/b/9v/3P/d/9//4f/j/+b/6P/r/+3/8P/y//T/9v/3//n/+f/6//r/+f/4//f/9v/1//P/8v/w/+//7f/s/+z/6//r/+z/7P/u/+//8f/0//f/+//+/wIABgALAA8AFAAZAB4AIwAnACsALwAzADYAOAA6ADsAPAA8ADsAOgA4ADUAMQAtACkAJAAeABgAEgALAAQA/v/3//D/6f/j/9z/1//R/8z/yP/E/8H/v/++/73/vf++/8D/wv/F/8n/zf/S/9f/3P/i/+j/7//1//v/AQAHAA0AEgAYAB0AIQAlACkALAAvADEAMgAzADMAMwAyADEALwAtACoAJwAkACEAHQAZABUAEQANAAoABgACAP///P/5//b/8//w/+7/7P/q/+n/5//n/+b/5f/l/+X/5v/m/+f/6P/p/+r/6//s/+7/7//x//L/9P/1//f/+f/6//z//f///wAAAQACAAMABQAGAAcACAAJAAoACwALAAwADAANAA0ADQANAA0ADQANAA0ADAAMAAsACgAJAAgABwAGAAUABAADAAIAAQAAAAAA///+//3//f/8//v/+//6//r/+v/6//r/+v/6//r/+v/6//v/+//7//z//P/9//3//v/+//////8AAAAAAAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  torneo_mesa_a: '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bgB0AHkAfQCAAIEAgQB/AHwAeAByAGwAZABcAFMASQA/ADUAKwAhABcADgAGAP7/9//y/+3/6v/o/+j/6f/r/+//8//5/wEACQARABsAJQAvADoARABOAFgAYQBpAHEAeAB9AIEAhACFAIUAgwCAAHwAdgBvAGYAXQBTAEgAPQAxACUAGQAOAAIA+P/u/+X/3v/X/9L/z//N/8z/zv/R/9X/2//j/+z/9v8BAA0AGgAnADUAQgBQAF0AagB2AIAAigCTAJoAnwCjAKUApQCkAKAAmwCVAI0AgwB4AGwAXwBRAEMANAAmABcACQD7/+7/4//Y/8//x//B/7z/uf+4/7n/vP/A/8f/zv/Y/+L/7v/7/wgAFgAlADMAQgBQAF4AawB3AIEAiwCTAJoAnwCiAKQApACiAJ8AmgCTAIsAggB3AGwAYABTAEYAOQAsAB8AEgAGAPv/8f/o/+H/2v/V/9L/0P/P/9D/0//X/9z/4//q//P//P8GABEAHAAnADEAPABGAFAAWQBhAGkAbwB0AHgAewB8AH0AfAB6AHYAcgBtAGcAYABZAFEASQBBADgAMAAoACEAGgATAA4ACQAFAAEA///+//7//v8AAAIABQAJAA4AEwAYAB4AJAAqADAANQA7AEAARQBJAE0AUABSAFQAVQBVAFQAUwBRAE4ASwBIAEQAPwA7ADYAMQAtACgAJAAgABwAGQAXABUAEwATABIAEwAUABYAGQAbAB8AIwAnACsAMAA0ADkAPgBCAEYASgBNAFAAUgBUAFUAVQBVAFQAUwBRAE4ASwBHAEMAPgA5ADQALwAqACUAIQAcABgAFAARAA4ACwAKAAkACAAJAAoACwAOABEAFAAYABwAIQAmACsAMAA1ADsAQABEAEkATQBRAFQAVwBZAFoAWwBbAFoAWQBYAFUAUgBPAEsARwBCAD4AOQA0AC8AKgAmACEAHQAaABYAEwARAA8ADgANAA0ADgAPABAAEgAVABgAGwAeACIAJgAqAC4AMgA2ADoAPQBAAEMARgBIAEoASwBMAEwATABMAEsASQBIAEYARABBAD8APAA5ADYAMwAxAC4ALAApACcAJgAkACMAIgAiACEAIgAiACMAJAAlACYAKAAqACsALQAvADEAMwA0ADYANwA4ADkAOgA6ADsAOwA7ADoAOQA4ADcANgA1ADMAMgAwAC8ALQAsACsAKgApACgAJwAnACcAJwAnACgAKQAqACsALAAuADAAMgAzADUANwA5ADsAPAA+AD8AQABBAEIAQgBCAEIAQgBBAEAAPgA9ADsAOQA3ADUAMgAwAC0AKwAoACYAJAAiACAAHwAeAB0AHAAcABwAHAAdAB4AHwAgACIAJAAnACkALAAuADEANAA3ADoAPAA/AEEAQwBFAEcASABJAEkASgBKAEkASABHAEYARABCAEAAPgA7ADgANgAzADAALQAqACgAJQAjACEAHwAdABwAGwAaABoAGgAaABsAHAAdAB8AIAAjACUAJwAqACwALwAxADQANwA5ADsAPgBAAEEAQwBEAEUARgBGAEYARgBGAEUARABDAEEAQAA+ADwAOgA3ADUAMwAxAC4ALAAqACgAJwAlACQAIwAiACEAIAAgACAAIQAhACIAIwAkACUAJwAoACoALAAuADAAMQAzADUANwA4ADoAOwA8AD0APgA+AD8APwA/AD8APgA+AD0APAA7ADoAOAA3ADUANAAyADEALwAuAC0ALAAqACkAKQAoACcAJwAnACcAJwAnACgAKQApACoAKwAsAC4ALwAwADEAMwA0ADUANgA3ADgAOQA6ADoAOwA7ADsAOwA7ADoAOQA5ADgANwA2ADUAMwAyADEAMAAuAC0ALAArACoAKQAoACgAJwAnACcAJwAoACgAKQApACoAKwAtAC4ALwAxADIANAA1ADcAOAA5ADsAPAA8AD0APgA+AD4APgA+AD4APQA8ADsAOgA5ADcANgA0ADIAMAAvAC0AKwApACgAJgAlACQAIwAiACIAIgAiACIAIgAjACQAJQAmACgAKgAsAC0ALwAyADQANgA4ADoAPAA9AD8AQABBAEIAQwBEAEQARABDAEMAQgBBAD8APgA8ADoAOAA2ADMAMQAvACwAKgAoACYAJAAjACEAIAAfAB4AHgAeAB4AHwAfACAAIgAjACUAJwApACsALgAwADIANQA3ADkAPAA+AD8AQQBCAEMARABFAEUARQBFAEQAQwBCAEEAPwA9ADsAOQA3ADQAMgAwAC0AKwApACcAJQAkACIAIQAgAB8AHwAfAB8AIAAhACIAIwAkACYAKAAqACwALgAwADIANAA3ADkAOgA8AD4APwBAAEEAQgBCAEIAQgBBAEEAQAA/AD0APAA6ADgANgA0ADMAMQAvAC0AKwApACgAJwAlACUAJAAjACMAIwAjACQAJQAlACcAKAApACsALAAuADAAMgAzADUANwA4ADkAOwA8AD0APQA+AD4APgA+AD4APQA8ADsAOgA5ADgANgA1ADMAMQAwAC4ALQArACoAKQAoACcAJgAmACYAJgAmACYAJwAnACgAKQAqACwALQAuADAAMQAzADUANgA3ADkAOgA7ADwAPAA9AD0APQA9AD0APAA8ADsAOgA5ADgANgA1ADQAMgAxAC8ALgAsACsAKgApACgAJwAmACYAJgAmACYAJgAnACcAKAApACoAKwAtAC4AMAAxADIANAA1ADcAOAA5ADoAOwA8ADwAPQA9AD0APQA9ADwAPAA7ADoAOQA4ADcANQA0ADIAMQAwAC4ALQAsACsAKgApACgAJwAnACcAJwAnACcAJwAoACgAKQAqACsALAAtAC8AMAAxADIANAA1ADYANwA4ADkAOgA6ADsAOwA7ADsAOwA7ADsAOgA5ADkAOAA3ADYANQA0ADMAMgAxADAALgAuAC0ALAArACoAKgAqACkAKQApACkAKgAqACoAKwAsACwALQAuAC8AMAAxADEAMgAzADQANQA2ADYANwA3ADgAOAA4ADgAOAA4ADgANwA3ADcANgA2ADUANAAzADMAMgAxADEAMAAvAC8ALgAuAC0ALQAtACwALAAsACwALAAtAC0ALQAuAC4ALwAvADAAMAAxADEAMgAzADMANAA0ADQANQA1ADUANQA2ADYANgA1ADUANQA1ADUANAA0ADMAMwAyADIAMQAxADEAMAAwAC8ALwAvAC4ALgAuAC4ALgAuAC4ALgAuAC8ALwAvADAAMAAwADEAMQAyADIAMwAzADMANAA0ADQANAA1ADUANQA1ADUANQA1ADQANAA0ADQAMwAzADIAMgAyADEAMQAwADAAMAAvAC8ALwAvAC4ALgAuAC4ALgAuAC4ALgAvAC8ALwAwADAAMAAxADEAMgAyADIAMwAzADQANAA0ADUANQA1ADUANQA1ADUANQA1ADUANAA0ADQAMwAzADMAMgAyADEAMQAwADAAMAAvAC8ALwAuAC4ALgAuAC4ALgAuAC4ALgAuAC8ALwAvADAAMAAwADEAMQAyADIAMwAzADMANAA0ADQANQA1ADUANQA1ADUANQA1ADUANQA0ADQANAAzADMAMwAyADIAMQAxADAAMAAwAC8ALwAvAC4ALgAuAC4ALgAuAC4ALgAuAC8ALwAvAC8AMAAwADAAMQAxADIAMgAyADMAMwA0ADQANAA0ADQANQA1ADUANQA1ADQANAA0ADQANAAzADMAMwAyADIAMgAxADEAMQAwADAAMAAvAC8ALwAvAC8ALwAvAC8ALwAvAC8ALwAwADAAMAAwADEAMQAxADIAMgAyADIAMwAzADMAMwAzADQANAA0ADQANAAzADMAMwAzADMAMwAyADIAMgAyADEAMQAxADEAMQAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMQAxADEAMQAxADEAMgAyADIAMgAyADMAMwAzADMAMwAzADMAMwAzADMAMwAzADIAMgAyADIAMgAyADEAMQAxADEAMQAxADAAMAAwADAAMAAwADAAMAAwADAAMAAwADEAMQAxADEAMQAxADIAMgAyADIAMgAyADIAMwAzADMAMwAzADMAMwAzADMAMwAzADIAMgAyADIAMgAyADIAMQAxADEAMQAxADEAMQAwADAAMAAwADAAMAAwADAAMAAwADAAMQAxADEAMQAxADEAMQAxADIAMgAyADIAMgAyADIAMgAzADMAMwAzADMAMwAzADMAMwAyADIAMgAyADIAMgAyADIAMgAxADEAMQAxADEAMQAxADEAMQAxADEAMQAxADEAMQAxADAAMAAwAC8ALwAvAC4ALgAuAC4ALQAtAC0ALAAsACwAKwArACsAKgAqACoAKQApACkAKAAoACcAJwAnACYAJgAlACUAJAAkACQAIwAjACIAIgAhACEAIQAgACAAHwAfAB8AHgAeAB4AHQAdABwAHAAcABsAGwAbABoAGgAaABkAGQAZABgAGAAXABcAFwAWABYAFgAVABUAFQAUABQAEwATABMAEgASABIAEQARABAAEAAQAA8ADwAOAA4ADgANAA0ADAAMAAwACwALAAsACgAKAAkACQAJAAgACAAIAAcABwAGAAYABgAFAAUABQAEAAQAAwADAAMAAgACAAIAAQABAAAAAAA=',
  torneo_mesa_b: 'UklGRkIYAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YR4YAAAAALoCgwXeDQ8WURwfIXcj0SMuJfQnMS0MN8U/GT/zLEcXVAmX61PRvdoN6RrK8bAOwn7ZxLO2j4mHZ4btiHSamMm3w5KXpooUjOaYJrBgvu69Orq3unjC+tbZ/KAn50K8StFFMT9PRIZVQGXDbPttM2usZqhj3GPYZV9nD2cFZGhdAlPGRio8MTR9K1UdPwh28BncB80vwbe2/K0mqDyl3aMsokyfHpwimkeavJwWoVWmPqs5rwWzs7gEwwrUjOq5AKUQmRmvH/EnNjS7QVBMDlKLU5tSdlG/UZRTslVvVopUeE+oR7A+hjbfL5cpyiF7F2MLUP+Y9DDrM+L42KHP4MZVv1C56rQ0skixPbIUtaG5eb/1xW7MndLl2Brg3ujy8h397wXSDHISKRjyHqwmPy5wNKw4NDvIPB4+Zj8gQFg/HDzqNQgtoCJEGA8PKAf9//j4+fFP61XlGeBS26DW4NFKzV7JpcZ9xQLGFshty63PgdSn2e3eOuST6S3vWPVZ/DMEhQy2FDUcuiJHKP0s8DAONDA2QTdUN6k2jzU5NJYyWTAULXsojSKjG0UU5AypBXj+JPem7zLoHuG02hfVRdAuzNPIUMbMxGrEM8URx9DJM80H0S/Vptly3p3jMuk877/1s/z4A1gLjhJbGZIfGSXjKeYtGjF6Mww14jUUNrs13TRwM1oxgy7lKpAmrCFhHM8W8hDKCmEE2P1k9zzxhutS5p/hZd2n2XHW1dPj0ZzQ98/lz1vQU9HS0t7Ud9eY2jPeOuKb5knrNfBN9Xz6rf/KBL8JeQ7nEvgWnhrSHZAg2iKxJBQm/iZsJ1wn0SbUJXAkqyKIIAceKBvxF3EUuhDgDPAI9QT1APr8EvlO9cLxe+6B69boe+Zx5L3iZ+Fy4ODfsN/c32HgO+Fq4uzjv+Xd5z/q3eyv76zyyvUA+UP8iP/GAvAF/wjnC54OHRFcE1YVCRdyGI4ZWhrSGvUaxBpCGnEZVxj0FksVXxM2EdYOSgycCdUG/QMeAT7+avur+A32mvNZ8VHvhe3767bqvOkP6bDooejf6GjpPOpW67PsUO4l8C7yYfS39ib5pvss/q8AJgOGBcgH4gnPC4YNAQ89EDYR6hFYEn8SXxL6EVARZRA+D+ENUwybCr8IyAa9BKgCkgCD/ob8ovre+ED3z/WR9IrzvfIu8t3xyvH18Vvy+/LS89v0EfZu9+z4gvor/N39kf8+Ad4CaATWBSAHQgg2CfkJhwreCv0K5AqUCg4KVQlrCFcHHQbDBFADygE5AKX+Ff2R+yH6y/iX94n2qPX29Hj0MPQg9En0q/RE9RH2D/c8+JH5Cfud/Ef+//+9AXgDKgXJBlAItQn0CgUM5QyPDf8NMw4rDuQNYQ2hDKkLegoaCY0H2wUJBB8CJQAk/iX8L/pL+IL22/Rd8w7y9PAT8G/vCu/m7gXvZu8H8OjwBPJZ8+D0lfZx+Gz6fvyg/sgA7QIHBQ4H+Ai/ClwMyA3+DvoPuRA4EXYRchErEaQQ3w/eDqUNOQyfCt8I/QYDBfgC5ADP/sL8xPre+Bb3c/X787PynvHB8B3wte+I75fv4O9j8BzxCPIk82r01fVg9wT5u/p+/EX+CwDIAXYDDgWLBukHIQkyChgL0AtZDLIM3AzWDKIMQQy3CwYLMQo9CS0IBwfPBYsEPgPvAaMAXf8j/vn84/vj+v35NPmI+Pz3kPdE9xn3Dfcf90/3mff893b4A/mh+U36BPvC+4T8SP0L/sr+g/8zANgAcgH9AXoC5wJFA5IDzwP9AxwELAQuBCQEDwTwA8kDmQNkAyoD7QKsAmsCKQLnAaYBZgEoAewAswB8AEcAFADj/7P/hf9Y/yz/Af/W/qv+gP5W/iz+A/7a/bP9jf1p/Uj9Kv0Q/fv86/zi/N/84/zu/AL9H/1E/XH9qP3m/Sz+ev7O/ij/h//p/00AswAYAXsB2wE1AooC1wIbA1UDhAOmA7wDxAO+A6sDigNbAx8D1wKEAiYCwAFSAd8AaADu/3T/+/6G/hb+rf1M/fb8q/xs/Dv8GPwD/P77B/wf/EX8efy5/AX9Wv24/R3+iP71/mT/0/8/AKcACgFlAbcB/wE8Am0CkQKoArECrgKdAoACVwIjAuYBoQFUAQMBrgBXAP//qv9X/wn/wv6C/kv+Hv77/eP91/3W/eH9+P0Y/kP+d/6y/vT+O/+F/9L/HgBpALEA9QAyAWgBlQG4AdEB3wHgAdYBwAGeAXABOQH4AK4AXQAHAK3/UP/z/pj+P/7r/Z79Wv0e/e78y/y0/Kv8sPzE/Of8GP1W/aH9+P1Z/sT+Nv+t/ycApAAfAZgBDAJ5At4CNwOFA8QD9QMVBCUEIwQQBOsDtQNuAxgDswJCAsUBPgGxAB4AiP/x/lz+y/1B/b/8SPze+4L7Nvv7+tL6vPq6+sv67/on+3D7yvs0/Kz8MP2//Vb+8/6T/zUA1QBxAQcClQIYA48D9wNQBJcEzQTvBP8E+wTjBLkEfQQvBNIDZgPuAmoC3gFLAbQAGgCB/+r+V/7M/Un90fxl/Af8uPt5+0r7Lfsi+yj7P/tm+5374/s3/Jb8AP1z/ez9a/7t/nD/8v9xAOwAYAHMAS8CiALUAhQDRwNsA4IDiwOGA3MDUwMnA+8CrgJjAhECuAFaAfoAlwA0ANP/dP8Z/8P+dP4r/uz9tf2H/WT9Sv07/Tb9O/1J/WD9gP2n/dT9CP5A/n3+u/78/j3/fv+9//r/NABqAJwAyADvAA8BKgE+AUsBUgFTAU4BQwEzAR4BBQHpAMoAqACFAGEAPAAYAPX/0/+0/5b/e/9k/1D/P/8y/yj/Iv8g/yH/Jf8r/zX/Qf9P/17/bv9//5H/o/+0/8T/1P/i/+//+v8EAAsAEQAUABUAFQASAA4ACAABAPj/7//l/9r/z//E/7n/r/+l/5z/lP+O/4j/hP+C/4H/gf+E/4f/jP+S/5r/o/+s/7f/wv/O/9n/5f/x//3/CAATAB0AJgAvADYAOwBAAEMARQBFAEQAQgA+ADkAMgAqACEAFwAMAAAA8//l/9j/yf+7/6z/nv+Q/4L/df9p/13/U/9J/0H/Ov81/zH/L/8v/zD/M/84/z//R/9S/17/a/96/4r/nP+u/8L/1v/q////FAAoADwATwBhAHEAgACOAJkAogCpAK0ArwCuAKoAowCaAI4AfwBuAFoARAAsABMA+P/c/8D/o/+G/2r/Tv80/xv/BP/w/t7+z/7D/rv+tv60/rf+vf7H/tT+5f75/hH/K/9I/2b/h/+p/8v/7v8RADMAVABzAJAAqwDEANgA6gD3AAEBBwEIAQUB/gDyAOMA0AC5AJ8AggBjAEEAHgD6/9b/sf+N/2r/Sf8p/wz/8v7b/sf+uP6s/qT+of6i/qf+sP69/s7+4v76/hT/Mf9P/2//kP+y/9P/9P8UADMAUABrAIMAmACqALgAwwDLAM4AzgDKAMMAuACrAJoAhwBxAFoAQQAnAAwA8v/X/73/o/+M/3X/Yf9P/z//Mv8n/x//G/8Z/xn/Hf8j/yv/Nv9C/1H/YP9x/4P/lf+n/7n/y//c/+z/+/8IABQAHgAnAC0AMgA1ADYANQAzAC8AKgAjABsAEwAJAP//9f/r/+L/2P/P/8f/v/+5/7P/r/+r/6n/qP+o/6r/rP+v/7L/t/+8/8H/xv/M/9H/1v/b/9//4v/l/+f/6P/p/+j/5v/k/+H/3f/Y/9P/zf/H/8H/u/+1/6//qv+l/6H/nf+a/5n/mP+Y/5n/nP+f/6P/qf+v/7b/vv/G/87/1//g/+n/8f/6/wEACAAOABQAGAAbAB0AHgAdABsAGAAUAA8ACQABAPn/8f/n/97/1P/K/8D/t/+t/6X/nf+W/5D/i/+H/4T/gv+C/4P/hf+I/4z/kf+X/57/pv+u/7b/vv/H/9D/2P/g/+f/7v/0//r//v8CAAQABgAGAAYABQADAAAA/P/4//P/7v/o/+P/3f/X/9L/zP/H/8P/v/+8/7n/uP+2/7b/tv+3/7n/u/+9/8D/xP/H/8v/zv/S/9b/2f/b/97/4P/h/+H/4f/h/9//3f/b/9f/1P/P/8v/xv/B/7z/t/+z/67/qv+n/6T/ov+h/6D/of+i/6X/qP+s/7H/t/++/8X/zf/V/97/5v/v//f///8HAA4AFAAZAB0AIAAiACMAIgAgABwAFwARAAoAAQD4/+7/4//X/8v/v/+z/6f/m/+Q/4b/fP90/23/Z/9j/2H/YP9h/2P/Z/9t/3X/ff+I/5P/n/+t/7v/yf/Y/+b/9f8DABAAHAAoADIAOgBCAEcASwBNAE0ASwBHAEEAOgAxACcAGwAOAAAA8v/j/9P/xP+1/6b/l/+K/37/c/9p/2H/Wv9W/1P/Uv9T/1X/Wv9g/2j/cv99/4n/lv+j/7L/wf/P/97/7f/6/wgAFAAfACgAMQA3ADwAQABBAEEAPwA8ADcAMAAoAB4AFAAIAPz/7//i/9X/yP+7/6//o/+Y/47/hv9+/3j/dP9w/2//b/9w/3P/eP99/4T/jP+V/5//qf+0/7//yv/V/+D/6v/0//3/BQAMABIAFwAaAB0AHgAdABwAGQAVABAACgADAPv/8v/q/+H/1//O/8X/vP+0/6z/pf+f/5n/lf+S/4//jv+O/5D/kv+V/5n/nv+k/6v/sv+5/8H/yf/R/9n/4f/o/+//9v/7/wAABAAHAAkACgAKAAkABwAEAAAA/P/3//H/6v/j/9z/1P/N/8X/vv+3/7D/qv+l/6D/nP+Z/5b/lf+V/5X/l/+Z/5z/oP+l/6v/sf+3/77/xv/N/9X/3P/j/+r/8f/3//z/AQAFAAgACgAMAAwADAAKAAgABQABAPz/9//x/+r/4//c/9X/zf/G/77/t/+w/6r/pP+f/5v/l/+U/5L/kf+R/5L/k/+W/5n/nf+i/6f/rf+0/7v/wv/K/9H/2P/g/+f/7f/0//r///8DAAcACgAMAA0ADQANAAsACQAGAAIA/v/5//P/7P/m/9//2P/Q/8n/wv+7/7X/rv+p/6P/n/+b/5j/lv+U/5P/lP+V/5b/mf+c/6H/pf+r/7D/t/+9/8T/y//S/9n/3//m/+z/8f/3//v///8CAAUABgAHAAcABwAFAAMAAAD8//j/8//u/+j/4v/c/9X/z//I/8L/vP+2/7H/rP+o/6T/of+f/53/nf+c/53/nv+g/6P/p/+q/6//tP+5/7//xP/K/9D/1v/c/+H/5v/r/+//8//2//n/+//8//z//P/7//r/+P/1//L/7v/q/+X/4P/b/9b/0P/L/8b/wf+8/7j/tP+x/67/q/+p/6j/qP+o/6j/qv+s/67/sf+0/7j/vf/B/8b/yv/P/9T/2f/d/+H/5f/p/+z/7v/w//L/8//z//P/8v/x/+//7P/p/+b/4v/e/9r/1f/R/8z/yP/D/7//vP+4/7X/sv+w/6//rf+t/63/rv+v/7H/s/+2/7n/vP/A/8T/yP/N/9H/1v/a/97/4v/m/+n/7P/u//D/8f/y//L/8f/x/+//7f/q/+j/5P/g/9z/2P/U/8//y//H/8L/vv+6/7f/tP+x/6//rf+s/6z/rP+s/63/r/+x/7T/t/+7/77/wv/H/8v/0P/U/9n/3f/h/+X/6P/r/+7/8P/x//L/8//z//L/8f/w/+3/6//o/+T/4f/d/9j/1P/Q/8v/x//D/7//u/+4/7X/sv+w/6//rf+t/63/rf+u/7D/sv+0/7f/uv+9/8H/xf/J/83/0f/V/9n/3f/h/+T/5//p/+v/7f/u/+//7//v/+7/7f/r/+n/5v/k/+H/3f/a/9b/0//P/8v/yP/E/8H/vv+8/7n/uP+2/7X/tP+0/7T/tf+2/7f/uf+7/73/wP/C/8X/yP/L/8//0v/V/9f/2v/d/9//4f/j/+T/5f/l/+b/5v/l/+T/4//i/+D/3v/c/9r/2P/V/9P/0P/O/8v/yf/H/8X/w//B/8D/v/++/77/vf++/77/v//A/8H/wv/E/8X/x//J/8v/zf/P/9H/0//V/9f/2P/a/9v/3P/d/93/3f/d/93/3f/c/9v/2v/Z/9j/1v/V/9P/0f/Q/87/zP/L/8n/yP/H/8b/xf/E/8T/xP/E/8T/xP/F/8X/xv/H/8j/yf/L/8z/zf/P/9D/0v/T/9T/1f/W/9f/2P/Z/9n/2f/a/9n/2f/Z/9j/2P/X/9b/1f/U/9P/0f/Q/8//zv/M/8v/yv/J/8j/x//H/8b/xv/G/8b/xv/G/8b/x//I/8j/yf/K/8v/zP/N/8//0P/R/9L/0//U/9X/1v/W/9f/2P/Y/9j/2P/Y/9j/2P/X/9f/1v/V/9T/1P/T/9L/0f/Q/87/zf/M/8z/y//K/8n/yP/I/8j/x//H/8f/x//H/8j/yP/I/8n/yv/K/8v/zP/N/87/z//Q/9H/0v/S/9P/1P/V/9X/1v/W/9b/1v/X/9f/1v/W/9b/1f/V/9T/1P/T/9L/0v/R/9D/z//O/87/zf/M/8z/y//K/8r/yv/J/8n/yf/J/8n/yf/K/8r/yv/L/8v/zP/M/83/zv/O/8//0P/Q/9H/0v/S/9P/0//T/9T/1P/U/9T/1P/U/9T/1P/U/9P/0//T/9L/0v/R/9H/0P/Q/8//zv/O/87/zf/N/8z/zP/M/8z/y//L/8v/y//M/8z/zP/M/8z/zf/N/87/zv/O/8//z//Q/9D/0P/R/9H/0f/S/9L/0v/S/9L/0v/S/9L/0v/S/9L/0f/R/9H/0P/Q/9D/z//P/8//zv/O/87/zv/N/83/zf/N/83/zf/N/83/zf/N/87/zv/O/87/zv/P/8//z//Q/9D/0P/Q/9H/0f/R/9H/0f/R/9H/0f/R/9H/0f/R/9H/0P/Q/9D/0P/P/8//z//P/87/zv/O/87/zv/N/83/zf/N/83/zf/N/83/zf/O/87/zv/O/8//z//P/8//0P/Q/9D/0f/R/9H/0f/R/9H/0v/S/9L/0v/S/9H/0f/R/9H/0f/Q/9D/0P/Q/8//z//P/87/zv/O/87/zf/N/83/zf/N/83/zf/N/83/zf/N/83/zv/O/87/zv/P/8//z//P/9D/0P/Q/9H/0f/R/9H/0f/R/9L/0v/S/9L/0v/R/9H/0f/R/9H/0P/Q/9D/0P/P/8//z//P/87/zv/O/87/zv/N/83/zf/N/83/zf/N/83/zv/O/87/zv/O/87/z//P/8//z//Q/9D/0P/Q/9D/0P/R/9H/0f/R/9H/0f/R/9H/0f/R/9D/0P/Q/9D/0P/Q/8//z//P/8//z//P/8//zv/O/87/zv/O/87/zv/O/87/zv/O/8//z//P/8//z//P/8//z//P/9D/0P/Q/9D/0P/Q/9D/0P/Q/9D/0P/Q/9D/0P/Q/9D/z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//0P/Q/9D/0P/Q/9D/0P/Q/9D/0P/Q/9D/0P/Q/9D/0P/Q/9D/0P/P/8//z//P/8//z//P/8//zv/O/87/zv/O/87/zv/O/87/zv/O/87/zv/P/8//z//P/8//z//P/9D/0P/Q/9D/0P/Q/9D/0P/Q/9D/0P/Q/9D/0P/Q/9D/0P/Q/9D/0P/Q/9D/z//P/8//z//P/8//z//P/87/zv/O/87/zv/O/87/zv/O/87/zv/O/87/z//P/8//z//P/8//z//P/8//0P/Q/9D/0P/Q/9D/0P/Q/9D/0P/Q/9D/0P/Q/9D/0P/Q/9D/0P/Q/9D/z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//Q/9D/0P/Q/9D/0P/R/9H/0v/S/9L/0//T/9P/1P/U/9T/1f/V/9X/1v/W/9b/1//X/9f/2P/Y/9j/2f/Z/9n/2v/a/9v/2//b/9z/3P/d/93/3f/e/97/3//f/9//4P/g/+H/4f/h/+L/4v/i/+P/4//k/+T/5P/l/+X/5f/m/+b/5v/n/+f/5//o/+j/6P/p/+n/6v/q/+r/6//r/+v/7P/s/+3/7f/t/+7/7v/u/+//7//w//D/8P/x//H/8v/y//L/8//z//P/9P/0//X/9f/1//b/9v/2//f/9//3//j/+P/5//n/+f/6//r/+v/7//v//P/8//z//f/9//3//v/+/////////wAAAAA=',
  torneo_mesa_c: 'UklGRtAUAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YawUAAAAACn+6PcD8hnwR/YlBE4UsCLCLFUyhTKoLNEosTL+RqdWRF7UX0NjpHCZeWJ0VlyyXMluJGplO5X/Ltwwr7mlrgESb6d4oW6kHTmtCJXTmzGoV5krjX2S2a64tj+eT5rss7XQnbi7mtiUU54Hr+S4C8Cuz8vi1esg7H3vP/29FOwsDj2vRG1InEzVUblVpVaKVSRVGFezWbJZ4FQtS6c/FTc6MzkxVyzQIG8NcvUY4FPT9M8f0tjSGcyivmyxKqr9qXOvIbeDvKO92bw/vvXEDtKr4/b0KAH4BgYJ1wvVEuwduymbMkE3zjhaOU86nztKPH07GjlyNbowwSo/I1MauRB4B1P/Zvgw8ubr/OSq3QHXU9JK0FLQwdDWzxfN08k4yPbJac971y3g0Och7jz0lvvOBAcPSxjBHrwh+yEmId4gyyFWI0sk0SP4IZkftx3NHJYcThw6GwQZ0RUXElsO+AoNCI0FXANhAXn/bv3z+tL3FvQY8FDsCOk35qTjJeHc3ibdVtxq3PbcU93/3PLbs9oV2tbaSt1C4TPmjesH8bb2zvxPA9oJ1Q/KFKYYxxu8HvUhjCU6KY8sLS/nMMUx6jFwMVkwlC4MLMEoxSQ4ICwbpxWfDxUJGgLT+m7zGOwE5WreidiS06DPrMySyibJSsj5x0rIX8lPyxrOp9HW1Zfa8N/z5ajs7fN6+/MCDQqlEMoWfxzCIXomgSq2LQ4wkzFgMowyIDIXMWIv9SzUKQ8mwCH+HN4XbRK+DOkGDQFK+7/1hvCz61rnieNI4Jvdf9vw2ezYdNiO2DvZdtox3Fre4+DC4/bme+pL7k7yafZ++nf+SgLyBW0JsQysD0oSfRRCFp4Xmxg/GYsZeRkGGTEYBReMFdUT6hHSD5ANKwutCCIGlwMbAbb+cfxR+lz4mfYN9b3zqvLW8UPx8/Dj8BHxd/ER8tnyzfPo9Cj2hff3+HP68Pto/db+OQCLAccC5APaBKcFRwa+Bg0HNAczBwcHsAYyBpAF0wQABBwDKgItASoAJ/8s/j79Y/yh+/j6bvoD+rv5mPmc+cj5GvqR+iv75fu8/Kz9sf7E/+MABgIqA0cEVgVTBjYH/AehCCEJeQmlCaIJbwkLCXcItgfKBrYFfAQhA6kBGwB//tv8Ofuf+RP4nfZD9Q30AvMn8oHxFPHh8OzwNfG98YPyhfPB9DH20feZ+YT7iP2f/70B2gPsBeoHygmFCxANZw6CD10Q9BBEEUsRCBF8EKgPkA44DaYL4AntB9YFpQNjARr/1/yj+oj4kPbE9CrzyvGq8M7vOO/s7ujuLe+374Xwk/Ha8lT0+/XF96r5ofuf/Zv/jAFoAygFwwYyCHAJeApHC9sLMwxODC8M1wtJC4sKoQmRCGIHGgbBBF8D+gGaAEf/Bf7c/NH75/oi+oT5EPnE+KH4pvjR+B/5jfkV+rX6Z/sm/O78uP2B/kP/+/+kADsBvQEoAnwCtgLXAt8CzwKpAm8CIwLJAWIB8wB+AAcAkf8f/7P+Uf76/bD9df1K/S/9I/0o/Tz9X/2P/cv9Ev5g/rb+EP9s/8r/JwCCANkAKwF2AbsB+AEtAlkCfAKXAqkCswK0Aq0CnwKJAm0CSQIeAu4BtgF5ATYB7ACdAEgA7v+P/yv/xP5Z/uz9fv0Q/aT8O/zX+3r7Jvvc+qD6cvpU+kn6Ufpu+qH66vpJ+7/7Svzp/Jv9Xf4t/wgA6gDQAbYClwNwBDwF9wWdBisHnQfwByIIMQgcCOIHhAcCB14GmgW5BL4DrgKNAWAALf/6/cv8pvuS+pP5rfjm90D3wPZn9jb2MPZT9p/2E/es92j4Qvk3+kH7XPyC/a7+2v8AARwCJwMdBPsEvAVeBt4GOwd0B4oHfAdMB/wGjgYGBmcFtQTzAycDVAJ+AasA3f8Z/2H+uv0k/aL8Nfze+537cvtd+1z7bfuQ+8H7//tH/Jb87PxD/Zz99P1I/pj+4v4l/2D/lf/B/+b/BQAdADEAQABMAFYAYABqAHUAggCRAKMAuQDRAOwACQEoAUcBZgGDAZ0BswHDAc0B0AHJAboBoAF9AU8BGAHYAI8APwDp/4//Mv/V/nn+IP7N/YH9Pv0G/dr8vPys/Kv8ufzX/AP9Pf2E/db9Mv6V/v7+av/W/0EAqAAJAWIBsAHyASYCTAJiAmkCYQJIAiIC7QGtAWIBDgG0AFUA9f+V/zf/3/6N/kT+Bf7S/az9lP2J/Y39nf27/eX9Gv5Y/p7+6f44/4n/2v8pAHQAuAD2ACoBVQF1AYkBkgGPAYEBaQFHARsB6QCwAHIAMgDw/67/bv8x//n+xv6a/nX+WP5E/jf+M/43/kP+Vf5s/on+qv7N/vP+Gf8+/2P/hf+l/8H/2v/v/wAADQAWABwAHwAgACAAHwAdABwAHAAdACEAJwAwADsASQBZAGsAfgCSAKYAuQDKANgA4gDnAOcA4QDUAL8AowB/AFQAIQDo/6n/Zf8e/9T+iv5A/vr9t/16/UX9Gf33/OH82Pzb/O38Df06/XX9vf0Q/m7+1P5C/7T/KQCfABMBgwHtAU4CpALuAioDVwNzA34DdwNfAzYD/AKzAlsC9wGIARABkgAQAI3/Cv+L/hL+of05/d78kfxS/CP8BPz3+/r7Dfwx/GT8pPzx/Ej9qP0P/nv+6v5a/8j/MwCZAPgATwGdAeABGAJEAmMCdwJ+AnkCaQJPAiwC/wHMAZIBVAESAc4AiABDAP7/vP99/0H/Cv/Y/qv+g/5i/kb+L/4e/hP+Df4L/g/+Fv4i/jH+Q/5Y/nH+i/6o/sf+5/4J/y3/Uv93/57/xf/s/xIAOQBeAIIApADEAOIA/AASASQBMQE6ATwBOgExASIBDgHzANMArgCDAFUAIwDu/7f/f/9H/xD/2/6p/nz+U/4w/hT+//3y/e798v3+/RL+L/5T/n/+sP7n/iL/X/+f/9//HgBcAJUAywD7ACQBRQFfAW8BdwF1AWsBVwE6ARYB6wC5AIIARwAJAMr/i/9N/xH/2f6m/nj+Uf4y/hv+DP4G/gn+FP4o/kP+Zv6O/rz+7/4k/1z/lP/N/wQAOABpAJYAvQDfAPoADgEbASEBIAEYAQkB9ADaALoAlwBwAEcAHQDx/8b/m/9z/03/Kf8K/+7+1/7E/rb+rP6n/qf+qv6y/r7+zP7d/vH+Bv8d/zX/Tf9l/33/lf+s/8H/1v/p//r/CgAZACYAMQA7AEQASwBRAFYAWQBbAFwAWwBaAFcAUgBMAEUAPAAyACYAGAAJAPj/5v/S/73/p/+Q/3n/Yf9K/zP/Hf8I//b+5f7W/sv+wv69/rz+v/7F/s/+3v7w/gX/Hv86/1j/eP+a/73/3/8CACMAQwBhAHwAlACoALgAwwDKAMwAyQDBALUApACPAHYAWgA8ABsA+P/V/7H/jv9s/0z/Lv8S//r+5f7V/sj+wP68/r3+wf7K/tb+5v75/g7/Jv8//1n/dP+P/6r/w//b//L/BgAZACgANQA/AEcASwBNAEwASQBEADwAMwApAB0AEAADAPb/6P/b/87/wf+1/6v/oP+X/4//iP+C/3z/eP90/3H/bv9s/2v/av9q/2r/av9r/2z/bf9v/3H/dP93/3v/gP+F/4v/kf+Z/6H/qf+y/7v/xf/P/9n/4v/s//X//f8EAAoADgARABMAEwARAA4ACQACAPn/7//k/9f/yv+7/6z/nf+P/4D/c/9m/1v/Uf9J/0P/P/89/z7/QP9G/03/Vv9h/27/fP+M/5z/rf+9/87/3v/t//v/BwASABsAIgAmACgAKAAlACAAGQAPAAQA9//p/9r/yv+6/6r/mf+K/3v/bv9i/1f/Tv9I/0P/Qf9B/0L/Rv9M/1T/Xf9o/3T/gf+O/5z/qv+4/8b/0//f/+r/9P/9/wQACQANAA8AEAAPAA0ACQAEAP3/9v/t/+T/2//R/8f/vf+z/6n/n/+W/47/hv9//3n/dP9w/23/av9p/2j/aP9p/2v/bv9x/3b/ev+A/4b/jP+T/5r/of+p/7D/uP/A/8j/z//W/93/5P/q/+//9P/3//v//f/+//7//f/7//j/9P/v/+n/4v/a/9H/yP++/7T/qf+f/5T/iv+B/3f/b/9o/2L/Xf9Z/1b/Vf9W/1j/XP9h/2f/b/93/4H/jP+X/6P/r/+7/8f/0v/d/+f/8P/4////BAAIAAsADAALAAkABQAAAPn/8f/p/9//1f/K/7//tP+p/5//lf+L/4P/e/91/3D/bP9p/2f/Z/9p/2v/b/9z/3n/f/+G/47/lv+e/6f/r/+3/77/xf/M/9L/1//b/97/4f/i/+P/4v/h/9//3f/a/9b/0v/N/8j/w/++/7n/tP+w/6v/p/+j/6D/nf+a/5j/lv+V/5X/lf+V/5X/lv+Y/5n/m/+d/6D/ov+l/6f/qv+t/6//sv+0/7f/uf+7/73/v//A/8H/w//D/8T/xP/F/8T/xP/D/8L/wf/A/77/vP+6/7j/tv+z/7H/rv+s/6n/p/+k/6L/oP+f/53/nP+c/5v/m/+c/5z/nv+f/6H/o/+m/6j/q/+u/7L/tf+4/7v/vv/B/8P/xf/H/8n/yv/K/8r/yv/J/8j/xv/E/8H/v/+8/7j/tf+x/67/q/+n/6T/of+e/5z/mv+Z/5j/l/+X/5f/mP+Z/5v/nf+f/6L/pf+o/6v/rv+x/7X/uP+7/73/wP/C/8T/xf/G/8f/x//H/8f/xv/F/8P/wv/A/77/vP+5/7f/tf+y/7D/rv+s/6r/qP+n/6X/pP+j/6P/ov+i/6L/ov+j/6P/pP+l/6b/p/+o/6n/qv+s/63/rv+w/7H/sv+z/7T/tf+2/7f/uP+4/7n/uv+6/7r/u/+7/7v/u/+7/7v/uv+6/7r/uf+4/7j/t/+2/7X/tP+z/7L/sf+v/67/rf+s/6v/qv+p/6j/qP+n/6f/pv+m/6b/pv+n/6f/qP+p/6r/q/+s/63/rv+w/7H/sv+z/7X/tv+3/7j/uf+5/7r/uv+7/7v/u/+7/7r/uv+5/7j/t/+2/7X/tP+z/7L/sf+w/6//rv+t/6z/rP+r/6v/qv+q/6r/qv+q/6v/q/+r/6z/rf+t/67/r/+v/7D/sf+x/7L/sv+z/7P/tP+0/7T/tP+0/7X/tP+0/7T/tP+0/7T/s/+z/7P/sv+y/7L/sf+x/7H/sf+w/7D/sP+w/7D/sP+v/6//r/+v/7D/sP+w/7D/sP+w/7D/sP+x/7H/sf+x/7H/sf+x/7L/sv+y/7L/sv+y/7L/sv+y/7L/sv+y/7L/sv+y/7L/sv+x/7H/sf+x/7H/sP+w/7D/sP+w/6//r/+v/6//r/+v/6//r/+v/6//r/+v/7D/sP+w/7D/sf+x/7L/sv+y/7P/s/+z/7P/tP+0/7T/tP+0/7T/tP+0/7T/tP+z/7P/s/+y/7L/sv+x/7H/sP+w/6//r/+u/67/rv+u/63/rf+t/63/rf+t/63/rv+u/67/r/+v/6//sP+w/7H/sf+y/7L/s/+z/7T/tP+0/7T/tf+1/7X/tf+1/7X/tP+0/7T/tP+z/7P/sv+y/7L/sf+x/7D/sP+w/6//r/+v/67/rv+u/67/rv+u/67/rv+u/67/r/+v/6//sP+w/7D/sf+x/7H/sf+y/7L/sv+z/7P/s/+z/7P/s/+z/7P/s/+z/7P/s/+y/7L/sv+y/7L/sf+x/7H/sf+x/7D/sP+w/7D/sP+w/7D/sP+w/7D/sP+w/7D/sP+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sP+w/7D/sP+w/7D/sP+w/7D/sP+w/7D/sf+x/7H/sf+x/7H/sf+x/7H/sv+y/7L/sv+y/7L/sv+y/7L/sv+y/7L/sv+y/7L/sv+y/7L/sf+x/7H/sf+x/7H/sf+w/7D/sP+w/7D/sP+w/7D/sP+w/7D/sP+w/7D/sP+w/7D/sP+w/7D/sP+x/7H/sf+x/7H/sv+y/7L/sv+y/7L/s/+z/7P/s/+z/7P/s/+z/7P/s/+y/7L/sv+y/7L/sf+x/7H/sf+w/7D/sP+w/7D/r/+v/6//r/+v/6//r/+v/6//r/+v/7D/sP+w/7D/sP+x/7H/sf+x/7L/sv+y/7L/sv+z/7P/s/+z/7P/s/+z/7P/s/+y/7L/sv+y/7L/sf+x/7H/sf+x/7D/sP+w/7D/sP+w/7D/sP+w/7D/sP+w/7D/sP+w/7D/sP+x/7H/sf+x/7H/sf+x/7L/sv+y/7L/sv+y/7L/sv+y/7L/sv+y/7L/sv+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sP+w/7D/sP+w/7D/sP+w/7D/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sf+w/7D/sP+w/7D/sP+w/7D/sP+w/7D/sP+x/7H/sf+x/7H/sf+x/7H/sf+x/7H/sv+y/7L/sv+y/7L/sv+y/7L/sv+y/7L/sv+y/7L/sf+x/7H/sf+x/7H/sf+x/7D/sP+w/7D/sP+w/7D/sP+w/7D/sP+w/7D/sP+w/7D/sP+x/7H/sf+x/7H/sf+x/7H/sv+y/7L/sv+y/7L/sv+y/7L/sv+y/7L/sv+y/7L/sf+x/7H/sf+x/7L/sv+z/7P/tP+0/7X/tf+2/7f/t/+4/7j/uf+6/7r/u/+7/7z/vf+9/77/v/+//8D/wf/B/8L/wv/D/8T/xP/F/8b/xv/H/8f/yP/J/8n/yv/L/8v/zP/M/83/zv/O/8//z//Q/9H/0f/S/9L/0//T/9T/1f/V/9b/1v/X/9j/2P/Z/9n/2v/a/9v/3P/c/93/3f/e/9//3//g/+H/4f/i/+L/4//k/+T/5f/l/+b/5//n/+j/6f/p/+r/6v/r/+z/7P/t/+3/7v/v/+//8P/w//H/8v/y//P/8//0//X/9f/2//b/9//4//j/+f/5//r/+//7//z//P/9//7//v//////AAA=',
  real_mesa_a: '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8P/4/wIADgAYAB0AIAAiACIAHwAZABoAIAAiACAAIwAoACUAHwAaABMABgD9//j/8f/o/+P/4v/g/+D/4f/h/+L/4f/e/9z/4P/m/+7/9P/1//T/9P/2//f//P8EAAoAEQAXABcAFAARABIAFwAbABsAGwAfACAAGwAUABEAEAAQABAADgAKAAMA/P/3//L/6v/i/9z/1v/Q/8z/y//L/8z/0P/X/+H/7v/9/wkAFAAdACQAKQAvADQANwA5ADcAMwAvACkAIQAaABEACAD+//b/7P/h/9r/1//W/9X/1v/a/93/4P/h/+T/6f/s/+//9P/7/wAABgAOABQAGQAdACAAIAAeAB0AHgAdABsAGQAYABQADwAKAAQA/f/5//T/7v/q/+j/5f/j/+L/4v/h/+D/4//o/+z/7//y//f//f8CAAgADQASABcAGwAdABwAGgAZABgAFwAVABEADQAJAAQA/v/6//b/8//y//H/8P/v/+7/7f/t/+7/8f/1//n//P///wEAAgAFAAcACQALAAwACwAJAAkACAAGAAMAAQAAAAAA///+//7/////////AAAAAAAAAAAAAAEAAgADAAQAAwACAAAA///9//v/+f/4//b/9v/4//n/+v/7//3///8BAAIABAAEAAQABAAEAAUABgAGAAYABgAFAAUABQAEAAQABAAFAAQABAADAAEAAAAAAAAA/////////v/9//3//P/8//v/+//6//r/+v/6//r/+v/7//z//P/8//3//v/+//7///8AAAEAAgAEAAUABwAIAAgACAAJAAkACQAIAAcABgAFAAQAAwABAP///f/7//n/+P/3//b/9//3//f/+P/4//n/+v/7//3//v8AAAEAAwAEAAUABgAHAAcACAAIAAgABwAGAAUABQAEAAMAAwACAAEAAAD//////v/9//z/+//6//r/+v/6//n/+f/5//r/+//8//3///8AAAIAAwAEAAUABQA=',
  real_mesa_b: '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EwATABYAEgAHAAEA///+//n/8//y//f/9f/n/9r/1//V/8//zf/T/9v/4f/q//X/AAAJAA8AFQAcAB8AHgAhACcAKgApACgAKwAuACwAJgAeABYADgAGAP3/9P/r/+T/3//c/93/3v/e/93/3f/d/+D/4//m/+v/7//x//P/9//6//7/AgAGAAoADwAQAA4ADwAQABUAHQAhACIAIwAkACAAGwAXABUAFAATABEADAAGAP7/9//x/+v/4v/b/9j/0v/N/8z/zf/O/9P/2v/g/+z/+/8HAA8AFwAfACUAKAAsADAAMgAxAC8ALAAnACAAGAASAAoAAAD4//H/6f/h/93/2//a/9v/3f/h/+T/5v/o/+3/8P/y//X/+f/+/wMACAAOABMAFgAZABoAGgAaABoAGQAWABQAEwARAA4ACgAFAAAA/P/3//L/7v/r/+n/5//m/+f/5//n/+j/6//v//L/9f/4//r//v8DAAcADAAQABUAGAAZABgAFwAWABUAFAARAA4ACgAGAAAA+//3//X/8//y//P/8v/x//D/7//v//H/9P/3//v//v8AAAIABAAGAAgACgAKAAoACQAIAAcABwAGAAMAAgACAAEA///+/////////////////////v///wAAAAAAAAAAAAD///7//P/7//r/+f/5//n/+v/8//3//f/+/wAAAgADAAMABAAEAAQABAAEAAQABAAFAAQAAwADAAMAAwACAAMAAwADAAMAAgACAAAAAAAAAAAA//8AAP/////+//7//v/9//z//P/8//z//P/8//z//P/8//z//P/8//3//f/+//7///8AAAEAAgADAAQABQAGAAYABwAHAAcABwAGAAYABQAEAAMAAgAAAP///f/8//v/+f/5//j/+P/4//j/+f/5//r/+//8//3///8AAAEAAgADAAUABgAGAAYABwAHAAYABQAFAAQAAwADAAMAAgACAAEAAAAAAP///v8=',
  real_mesa_c: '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cwBxAG4AXABAACQACgDx/93/0f/J/8T/wv/B/8D/wf/A/7z/uv+8/7//w//L/9X/4v/w//r/AQAMABgAHgAhACMAJwArAC0AKgApAC4AMgAwACkAIgAZAA4ABgABAPr/9v/0/+//5//i/97/2//c/9z/2v/d/+L/5v/u//j//f8AAAUABwAHAAwAEQARABEAFQAXABcAFgAUABAADwANAAYAAwACAP//+//5//n/+f/5//f/+P/8/wAAAgAGAAkACAAIAAoACwAGAAEA/v/+//z/+v/6//r/9v/w/+r/6P/p/+f/5v/q//D/9P/4//3/AwAHAAgADAAQABIAEAARABMAFAAUABMAFAAVABQAEQANAAoABQABAPz/+P/1//T/8//z//T/8//x//H/8f/x//H/8f/0//f/+P/5//v//P/8//3///8AAAIABAAGAAgABwAHAAkADAANAA4AEAARAA8ADAAKAAkACQAJAAkACAAFAAIA///8//n/9P/w/+7/7P/p/+j/6f/q/+v/7f/w//X/+v///wQACQAMAA4AEQAUABYAGAAZABgAFgATABAADQAKAAYAAgD+//r/9v/z//D/8P/v/+//8P/x//L/8v/z//T/9v/4//r//P///wIABAAHAAkACwANAA4ADgAOAA0ADAALAAoACgAJAAcABQADAAAA/v/7//n/+P/3//X/9P/0//T/9P/0//T/9v/4//n/+v/8//3///8BAAQABgAIAAoACwAMAAsACgAKAAoACQAIAAYABQADAAAA/v/8//v/+v/6//r/+v/6//n/+f/5//n/+v/7//3///8AAAEAAgADAAMABAAFAAUABAAEAAMAAwACAAEAAAAAAAAAAAD/////AAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAP/////+//3//f/9//z//f/9//3//f/+////AAABAAIAAgACAAIAAgACAAIAAwADAAMAAwACAAIAAgA=',
  son1_mesa_a: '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9//1//P/8v/z//X/+P/7//7/AQADAAQABAADAAAA/f/5//T/8P/t/+r/6v/r/+3/8P/z//f/+v/8//z//P/5//X/8f/s/+j/5P/h/+D/4P/h/+T/5//q/+7/8P/x//H/7//t/+n/5v/i/97/3P/a/9r/2//c/9//4v/l/+f/6f/r/+v/6v/p/+f/5f/j/+H/3//e/97/3//g/+P/5v/p/+3/8P/y//T/9f/1//T/8//x//D/7v/u/+7/7//x//T/+P/9/wAABAAIAAsADAANAAwACwAJAAgABgAGAAcACAALAA8AFAAZAB4AIgAmACgAKQAoACcAJgAkACIAIQAhACIAJAAnACsALwAzADcAOgA8AD0APQA8ADoAOAA2ADUAMwAzADMANAA2ADgAOwA9AD8AQABBAEEAQAA/AD0AOwA4ADYAMwAyADAAMAAwADAAMQAyADMANAA0ADQAMgAwAC0AKgAmACMAHwAcABkAGAAXABcAFwAYABkAGQAZABgAFgATABAACwAHAAIA///8//r/+P/4//j/+f/5//r/+v/5//j/9v/y/+//6v/m/+P/3//d/9v/2v/a/9v/3P/d/93/3f/c/9v/2f/X/9T/0f/O/8v/yf/H/8b/xv/G/8f/yP/J/8r/yv/K/8r/yf/I/8b/xP/C/8D/v/+9/73/vf+9/77/v//B/8P/xP/F/8b/xv/F/8T/w//B/7//vv+9/73/vf++/8D/wv/E/8f/yf/K/8v/y//L/8r/yP/G/8X/xP/D/8T/xf/G/8j/y//N/9D/0f/T/9P/0//S/9H/0P/P/87/zf/N/83/z//Q/9L/1P/W/9j/2f/a/9v/2//a/9n/2P/X/9b/1v/W/9b/1//Y/9n/2//d/97/3//g/+H/4f/h/+D/3//e/93/3f/c/9z/3P/d/97/4P/i/+P/5f/m/+f/5//n/+b/5f/k/+P/4v/h/+H/4v/j/+X/5//p/+r/7P/t/+7/7v/u/+3/7P/r/+v/6v/q/+r/7P/t/+//8f/z//X/9//4//n/+f/5//n/+P/4//f/9//4//n/+v/8//7/AAABAAMABAAGAAYABwAHAAcABwAHAAcABwAIAAkACgALAA0ADwAQABIAFAAVABYAFwAXABcAFwAXABYAFgAWABYAFwAYABkAGwAcAB4AHwAgACEAIQAhACEAIAAfAB4AHQAcABwAHAAdAB4AHwAgACEAIgAiACIAIQAgAB8AHQAcABoAGQAYABcAFwAXABgAGAAZABkAGQAYABcAFgAVABMAEQAPAA0ADAALAAoACQAJAAkACAAIAAgABwAHAAUABAADAAEAAAD+//3/+//6//n/+P/3//f/9v/2//b/9v/1//T/8//y//H/7//u/+z/6//p/+j/6P/n/+f/5//o/+j/6P/o/+j/5//m/+X/5P/j/+L/4f/g/9//3//g/+D/4f/i/+P/4//k/+T/4//j/+L/4f/h/+D/4P/g/+D/4P/h/+L/4//k/+X/5v/n/+f/5//n/+f/5v/m/+b/5v/m/+f/6P/p/+r/6//s/+3/7v/v/+//7//w//D/8P/w//D/8P/w//D/8f/y//P/9P/1//b/9//3//j/+P/5//n/+P/4//j/+P/4//j/+P/5//n/+v/7//z//f/9//7//v/+//3//f/8//v/+//7//v/+//7//z//P/9//3//v/+//7//f/9//z/+//7//r/+f/5//n/+f/5//n/+f/5//r/+v/5//n/+f/4//f/9v/2//X/9P/0//P/8//z//P/8//z//P/8//z//P/8//y//H/8f/w/+//7//u/+7/7f/t/+3/7v/u/+7/7v/u/+7/7v/u/+3/7f/s/+v/6//r/+r/6v/q/+v/6//r/+z/7P/t/+3/7f/t/+z/7P/r/+v/6v/q/+r/6v/r/+v/7P/s/+3/7f/u/+7/7v/u/+3/7f/t/+z/7P/s/+z/7P/t/+3/7v/u/+//7//v/+//7//v/+//7//u/+7/7v/u/+7/7v/u/+7/7v/v/+//7//w//D/8P/v/+//7//u/+7/7f/t/+3/7f/t/+3/7f/t/+3/7v/u/+7/7v/t/+3/7P/s/+v/6//q/+r/6v/q/+r/6v/q/+v/6//r/+v/6//q/+r/6v/p/+n/6P/o/+j/6P/o/+j/6P/p/+n/6f/p/+n/6f/p/+n/6f/o/+j/6P/o/+j/6P/p/+n/6f/q/+r/6//r/+v/7P/s/+z/7P/s/+z/7P/s/+3/7f/u/+7/7//v//D/8f/x//L/8v/z//P/9P/0//T/9P/1//X/9v/2//f/+P/4//n/+v/7//z//P/9//3//v/+//7//v//////AAAAAAAAAQACAAMAAwAEAAUABQAGAAYABgAGAAYABwAHAAcACAAIAAkACQAKAAoACwALAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADQANAA0ADQANAA0ADQANAA0ADQAMAAwADAALAAsACwALAAoACgAKAAoACgAKAAoACQAJAAgACAAHAAcABgAFAAUABAAEAAMAAwADAAIAAgACAAEAAQAAAAAAAAD///7//f/9//z/+//7//r/+v/6//n/+f/5//j/+P/3//f/9v/1//T/9P/z//L/8v/x//H/8f/w//D/8P/w/+//7//v/+7/7v/t/+z/7P/r/+v/6//r/+r/6v/q/+r/6v/q/+r/6v/p/+n/6f/p/+j/6P/o/+f/5//n/+f/5//n/+f/6P/o/+j/6P/o/+j/6P/o/+f/5//n/+f/5//n/+f/5//o/+j/6P/o/+n/6f/p/+n/6f/p/+n/6P/o/+j/6P/o/+n/6f/p/+n/6v/q/+r/6v/q/+r/6v/q/+r/6v/q/+r/6v/q/+r/6v/r/+v/6//r/+v/6//s/+z/6//r/+v/6//r/+v/6//r/+v/6//r/+z/7P/s/+z/7P/s/+z/7P/s/+z/7P/s/+z/7P/s/+z/7P/s/+3/7f/t/+3/7v/u/+7/7v/u/+7/7v/u/+7/7v/u/+7/7v/u/+//7//v//D/8P/w//D/8P/w//D/8P/w//H/8f/x//H/8f/y//L/8//z//P/9P/0//T/9P/0//T/9f/1//X/9f/1//b/9v/2//f/9//3//j/+P/4//n/+f/5//n/+f/5//n/+v/6//r/+v/7//v/+//8//z//P/8//3//f/9//3//f/9//3//f/9//3//f/9//7//v/+//7//v///////v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/9//3//f/8//z//P/8//v/+//7//v/+//7//v/+//7//r/+v/6//n/+f/5//j/+P/4//f/9//3//f/9//3//b/9v/2//b/9f/1//X/9P/0//T/8//z//P/8//y//L/8v/y//L/8v/y//L/8f/x//H/8f/w//D/8P/w/+//7//v/+//7//v//D/8P/w/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v//D/8P/w//D/8P/w//D/8P/w//D/8P/w//D/8f/x//H/8f/y//L/8v/z//P/8//z//P/8//z//P/8//0//T/9P/0//X/9f/1//b/9v/2//b/9v/3//f/9//3//f/9//3//f/+P/4//j/+P/5//n/+f/5//n/+f/6//r/+f/5//n/+f/6//r/+v/6//r/+v/6//v/+//7//v/+//7//v/+v/6//r/+v/6//r/+v/6//r/+v/6//r/+v/6//r/+v/6//r/+f/5//n/+f/5//n/+f/5//n/+f/5//n/+f/4//j/+P/4//j/9//3//f/9//3//b/9v/2//b/9v/2//b/9v/2//b/9v/2//X/9f/1//X/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//P/8//z//P/8//z//L/8v/y//L/8//z//P/8//z//P/8v/y//L/8v/y//L/8v/x//H/8f/x//H/8v/y//L/8v/y//L/8v/x//H/8f/x//H/8f/x//H/8f/x//H/8f/x//H/8f/x//H/8f/x//D/8P/w//D/8P/w//D/8P/w//D/8P/w//D/8P/w//D/8P/w//D/7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7v/u/+7/7v/u/+7/7v/u/+7/7v/u/+7/7v/u/+7/7v/u/+7/7v/u/+7/7v/u/+7/7v/u/+7/7v/u/+7/7v/v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//w//D/8P/w//D/8P/w//H/8f/x//H/8f/x//H/8f/y//L/8v/y//P/8//z//P/9P/0//T/9P/0//T/9P/0//X/9f/1//X/9v/2//b/9//3//f/9//3//j/+P/4//j/+P/4//j/+f/5//n/+f/6//r/+v/6//v/+//7//v/+//7//v/+//7//v/+//8//z//P/8//z//P/9//3//f/9//3//f/9//z//P/8//z//f/9//3//f/9//3//f/9//3//f/9//3//P/8//z//P/8//z//P/8//z//P/8//z//P/7//v/+//7//v/+//6//r/+v/6//r/+f/5//n/+f/5//n/+f/5//n/+P/4//j/+P/3//f/9//3//f/9v/2//b/9v/2//b/9v/2//b/9f/1//X/9f/1//T/9P/0//T/9P/0//T/9P/0//T/8//z//P/8//z//P/8//y//L/8v/y//L/8v/y//L/8v/y//L/8v/y//L/8v/y//H/8f/x//H/8f/x//H/8f/x//H/8f/x//H/8f/x//H/8f/x//H/8f/x//H/8f/x//H/8f/x//H/8v/y//L/8v/y//L/8v/y//L/8v/y//L/8v/y//L/8v/y//L/8v/y//L/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0//T/9P/0/w==',
  son1_mesa_b: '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CQAMABIAHAAnADIAPABCAEQAQQA6AC8AIwAWAAsAAwAAAAAABQAMABUAHgAmACsALAAqACUAHQAUAAoAAgD8//f/9f/0//b/+f/9/wEABAAHAAkACQAIAAQAAAD6//L/6//k/97/2v/Y/9j/2//f/+X/6//w//T/9v/0//D/6f/g/9X/y//C/7z/uv+7/8H/yf/T/93/5v/r/+3/6v/j/9j/zP/A/7X/r/+s/6//tf+//8r/1v/f/+b/6P/m/+H/2f/P/8b/vv+4/7b/uP+8/8T/zf/X/9//5v/r/+z/6//o/+P/3v/Y/9T/0v/R/9L/1v/b/+H/5//u//T/+v/+/wAAAQABAAAA/P/4//P/7v/s/+v/7f/y//n/AgAMABYAHwAkACYAJAAfABcADgAFAP//+//8/wAABwASAB4AKgA0ADsAPQA7ADUALAAiABcADgAIAAcACgAQABoAJQAwADoAQABCAEEAOwAzACkAIAAYABIAEAAQABQAGQAgACcALQAyADUANQAzADAAKwAlAB8AGQAUABAADgANAA4AEQAVABoAHwAkACcAKQAoACYAIAAZABEACQABAPz/+f/5//z/AAAIABEAGQAfACIAIQAdABQACgD///P/6v/k/+L/5f/s//b/AAAKABIAFgAWABEACAD+//L/5v/d/9f/1f/Y/93/5v/v//f//v8BAAIAAAD6//L/6f/g/9j/0v/P/87/0P/V/9r/4P/l/+r/7P/t/+z/6f/k/97/2P/S/83/yP/F/8T/xP/H/8v/0P/W/9z/4f/k/+T/4f/c/9T/y//C/7r/tP+x/7L/t/+//8j/0v/b/+H/5P/i/93/1P/J/77/tP+t/6n/qf+u/7f/wf/M/9f/3v/i/+L/3v/W/8z/wf+4/7H/rf+t/7H/uP/C/8v/1f/c/+D/4f/f/9v/1f/O/8j/wv+//73/vv/C/8b/zP/T/9r/3//k/+f/6f/o/+b/4v/e/9n/1P/R/8//z//S/9f/3v/m/+//9//9/wEAAgAAAP3/9v/u/+f/4f/e/97/4v/p//P///8KABQAGwAeAB0AGAAQAAYA/f/1//H/8P/z//v/BAAQABwAJgAtADAALwArACQAGwATAAsABgAFAAYACwASABsAJAAsADIANgA3ADUAMQArACUAHwAZABYAFAAUABYAGgAfACQAKgAvADIANQA1ADMAMAArACUAHgAXABIADgANAA4AEgAYAB8AJgAtADEAMwAxACsAJAAaAA8ABgD///v/+//+/wQADAAVAB4AJAAnACYAIQAZAA4AAwD5//D/6//q/+z/8v/6/wIACgARABQAFAARAAoAAQD4/+//5//i/9//4P/k/+n/8P/2//z///8AAAAA/v/5//P/7f/n/+H/3f/a/9r/2//d/+L/5//s//H/9f/3//j/9v/y/+z/5f/e/9j/0//Q/9D/0//Y/9//5//v//b/+v/7//j/8//r/+L/2f/R/8z/yv/M/9L/2v/k/+7/9//9/////f/4//D/5//d/9X/0P/O/8//1P/b/+T/7f/1//v//v/+//v/9f/u/+f/4P/b/9j/1//Z/97/5P/q//H/9v/7//3//f/7//j/8//u/+n/5f/h/+D/4P/i/+X/6v/w//b/+/8AAAEAAgAAAP3/+P/x/+r/5f/h/9//4P/l/+v/8//8/wIACAALAAsABwABAPr/8f/p/+P/4P/g/+T/6v/z//z/BAALAA8AEAANAAcAAAD4//D/6f/l/+X/5//s//T//P8DAAkADgAPAA4ACwAFAAAA+f/z/+//7f/t/+//8//4//7/AgAHAAsADAAMAAsABwADAP//+v/1//L/8P/w//L/9f/6/wAABAAJAA0ADwAOAAsABgAAAPr/8//u/+r/6f/r//D/9v/+/wQACgAOAA8ADQAIAAEA+f/x/+n/5P/i/+P/5//t//X//f8DAAcACQAIAAMA/f/1/+3/5v/g/93/3f/g/+T/6v/x//f/+//+//7//P/4//L/7P/m/+D/3f/b/9r/3P/f/+T/6P/t//H/8//0//T/8v/u/+r/5f/g/9v/2P/W/9b/2f/c/+H/5//t//H/9f/2//X/8f/s/+b/3//Z/9X/0//U/9f/3f/k/+z/8//5//z//P/5//T/7v/m/+D/2//Y/9j/2//g/+j/8P/3//3/AAACAAAA/v/4//L/7P/n/+T/4//l/+n/7v/1//v/AAAEAAcABwAGAAMAAAD7//f/8//x//D/8f/0//j//P8AAAUACQAMAA4ADgANAAoABgABAP7/+v/4//f/+P/7/wAABAAKABAAFAAWABcAFQARAAwABQAAAPz/+f/4//n//v8CAAkAEAAWABkAGwAZABYAEAAJAAIA/f/5//f/+P/7/wAABQAMABEAFQAXABYAFAAPAAkAAwD+//r/9//3//j/+////wMABwALAA4ADwAOAAwACAAEAAAA+//4//X/9P/0//b/+P/8/wAAAgAFAAcABwAGAAQAAAD8//j/8//v/+z/7P/t/+//9P/4//3/AQADAAQAAwAAAPz/9v/w/+v/5v/k/+T/5v/r//D/9v/7////AQAAAP//+//1/+7/6P/k/+H/4P/h/+X/6v/v//T/+f/7//z/+//4//P/7v/p/+T/4f/f/+D/4f/k/+j/7P/w//P/9f/2//X/8//w/+z/6P/k/+H/3//e/9//4f/k/+f/6//v//L/8//0//L/8P/s/+j/5P/g/93/2//c/93/4f/l/+r/7//z//X/9f/0//H/7P/n/+L/3f/b/9r/2//e/+P/6f/u//P/9v/4//f/9P/w/+v/5v/i/9//3f/e/+H/5f/p/+7/8//3//n/+f/4//b/8v/u/+r/5//m/+X/5v/o/+v/7//z//f/+v/8//3//f/7//n/9v/z//D/7v/t/+3/7v/x//T/+P/8////AQADAAMAAgAAAP7/+v/2//P/8f/x//L/9f/5//3/AQAFAAgACgAKAAgABAAAAP3/+f/1//T/9P/2//r//v8CAAcACgAMAA0ACwAIAAQAAAD9//n/9//2//f/+f/9/wAABAAHAAoACwAKAAgABQACAP///P/5//f/9//3//n/+//+/wAAAwAFAAYABgAFAAMAAAD+//r/9//1//T/8//0//b/+f/8////AAACAAMAAgAAAP7/+v/2//L/7//u/+3/7v/x//T/+P/8////AAAAAP///P/5//T/8P/s/+r/6f/q/+z/7//z//f/+v/8//3//f/7//j/9P/w/+z/6v/o/+j/6f/s/+//8v/1//j/+v/6//n/+P/1//L/7//t/+v/6v/q/+r/7P/v//H/9P/3//j/+f/5//j/9//0//L/7//t/+v/6//r/+z/7//y//X/+P/6//z//P/7//n/9//z//D/7v/s/+v/7P/u//H/9P/4//v//f///////f/7//f/9P/x/+7/7f/t/+7/8f/0//f/+//9////AAD///3/+v/3//T/8f/w/+//7//x//P/9v/5//z//v///////v/9//r/+P/2//P/8v/x//H/8v/0//b/+f/7//3//v///////v/8//r/9//1//P/8v/x//L/9P/2//n/+//+////AAAAAP///f/6//f/9P/y//H/8f/y//T/9//6//3///8AAAAAAAD///z/+f/2//P/8v/x//H/8//1//j/+//9////AAAAAP///f/6//j/9f/z//L/8f/y//P/9f/3//r//P/9//7//v/9//v/+f/3//T/8//x//H/8f/y//P/9f/3//n/+v/7//v/+//6//j/9f/z//H/7//u/+7/7//w//L/9P/3//j/+v/6//n/+P/1//P/8P/u/+z/6//r/+z/7v/w//P/9f/3//j/+P/3//X/8v/v/+3/6//q/+n/6v/r/+3/8P/y//T/9f/2//X/9P/y//D/7v/s/+r/6v/q/+r/7P/u//D/8f/z//T/9f/0//T/8v/x/+//7f/s/+v/6//r/+3/7v/w//L/9P/1//b/9v/2//X/8//x//D/7v/t/+3/7f/v//D/8v/1//f/+f/6//r/+f/4//b/9P/y//H/8P/w//D/8v/0//f/+f/7//z//f/9//z/+v/5//f/9f/0//P/8//0//b/+P/6//z//v/////////+//z/+//5//j/9//2//f/+P/5//v//P/+////AAAAAAAA///+//3/+//6//n/+P/4//n/+v/7//3//v8AAAAAAAAAAAAA///9//v/+v/4//j/9//4//n/+v/8//7///8AAAAAAAD///7//P/6//j/9//2//b/9//4//r/+//9//7///////7//f/7//n/+P/2//X/9f/1//b/9//4//r/+//8//3//P/8//v/+f/3//b/9f/0//P/9P/0//X/9//4//n/+v/6//r/+v/5//j/9v/1//P/8//y//L/8v/z//X/9v/3//j/+f/5//n/+P/2//X/8//y//H/8P/w//H/8v/z//X/9v/3//j/+P/3//b/9f/z//L/8P/v/+//7//w//H/8//0//b/9v/3//f/9v/1//P/8v/x//D/7//v/+//8P/x//L/9P/1//b/9v/2//X/9P/z//L/8P/w/+//7//v//D/8f/y//P/9P/1//X/9f/1//T/8//y//H/8P/v/+//7//w//H/8v/z//X/9f/2//b/9v/1//T/8//y//H/8P/w//D/8f/y//P/9f/2//f/9//3//f/9v/1//T/8//y//H/8f/y//P/9P/1//f/+P/4//n/+f/4//f/9v/1//T/9P/z//P/9P/1//b/9//4//n/+f/6//n/+f/4//f/9//2//X/9f/1//b/9v/3//j/+f/5//r/+v/6//n/+f/4//j/9//2//b/9v/2//f/9//4//n/+f/6//r/+v/5//n/+P/3//f/9v/2//b/9v/3//f/+P/4//n/+f/5//n/+P/4//f/9//2//b/9v/2//b/9v/3//f/9//4//j/+P/3//f/9//2//b/9v/2//X/9f/2//b/9v/2//b/9//3//f/9//2//b/9v/2//b/9f/1//X/9v/2//b/9v/2//b/9v/2//b/9v/2//b/9v/2//b/9v/2//b/9v/2//b/9v/2//b/9v/2/w==',
  son1_mesa_c: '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8f8JACEANAA/AEAANwAjAAkA7//W/8T/u/+//83/5P///xgALgA6ADoALgAZAP3/4P/G/7b/sP+4/8r/5P8AABkAKwAzAC8AIAAKAPH/2P/F/7n/uP/B/9L/6P///xMAIQAoACYAGwAKAPf/4//S/8f/xf/K/9f/6f/+/xEAIAApACoAJAAXAAUA9P/j/9b/0P/S/9z/7P8AABUAKAA1ADoANgAqABcAAgDu/97/1v/Y/+T/9/8OACYAOgBGAEkAQgAzAB4ACAD1/+f/4//n//T/BwAdADMARABNAE4ARgA3ACQADwD///P/8P/1/wAAEgAlADcARQBMAEwARAA3ACcAFwAJAAAA/P/9/wQAEQAgAC8APQBGAEkARgA8AC4AHgANAAAA+f/4//7/CQAYACoAOQBEAEgARQA7ACsAGgAIAPr/8v/w//b/AQASACQANAA/AEMAPwA0ACMAEAD+//D/6f/p//H///8QACEALgA2ADgAMgAmABYABgD4/+3/6P/p//D/+/8IABYAIQApACsAJwAeABEAAwD3/+z/5v/m/+v/9P8AAAwAGAAgACMAIQAaABAABAD4/+3/5v/j/+X/7f/4/wUAEgAdACMAIwAdABMABAD3/+r/4f/f/+P/7f/6/wgAFgAgACUAJAAdABEABAD3/+z/5f/k/+n/8v///wwAGQAiACYAJQAeABMABwD7//L/7P/s//L/+/8GABIAHAAjACcAJQAgABgADgAFAP7/+f/3//r/AAAIABMAHQAmACsALAApACIAGQAPAAUAAAD9////AwANABcAIgAsADEAMwAwACoAIAAWAAwABAABAAIABwAQABwAKAAyADgAOQA2AC4AIwAXAA0ABgAEAAYADQAXACIALAAzADcANwAzACwAIgAZABEACwAJAAoADwAXACAAKAAvADMAMwAwACkAIQAYABAACwAIAAkADAASABoAIQAnACsALAAqACYAHwAXAA8ACAADAAEAAwAIAA8AFwAfACUAJwAmACEAGQAPAAYA///7//r//P8BAAkAEQAYAB0AHwAdABgAEAAHAAAA+P/0//P/9v/8/wIACwASABYAGAAVABAACAAAAPn/9P/x//H/9f/6/wAABQALAA4ADwAOAAsABgAAAPv/9v/y//H/8v/2//v/AQAHAAsADgAOAAwACAACAP3/+P/0//L/8//2//z/AQAHAA0AEQASABEADQAIAAEA/P/3//T/9f/5////BgAOABQAGAAYABYAEQALAAQAAAD8//v//f8BAAcADQATABgAGwAbABoAFgARAAsABwAEAAMABAAIAA0AEwAYABwAHwAfAB4AGgAWABIADwAMAAsACwANABAAFQAZAB0AIQAjACMAIQAeABoAFQARAA0ADAANABEAFgAbACAAJQAnACcAJAAgABsAFQARAA4ADQAOABIAFgAcACEAJQAnACYAJAAfABoAFAAPAAwADAAOABIAFwAcACAAIwAjACIAHwAaABYAEgAPAA0ADQAOABAAEwAWABkAHAAdAB0AGwAZABUAEgAOAAsACgAJAAsADQAQABQAFwAZABkAGQAWABMADwALAAgABQAEAAUABwALAA8AEwAWABgAFwAVABAACwAGAAIAAAAAAAEABQAJAA4AEQAUABQAEwAPAAsABwADAAAAAAAAAAEABAAHAAsADgAQABEAEAANAAoABgADAAEAAAAAAAIABAAHAAkADAANAA4ADgANAAwACgAHAAUAAwACAAEAAgAFAAgACwAPABEAEwATABEADgAKAAcABAACAAIABAAHAAsADwATABYAFwAWABQAEQANAAkABgAFAAYACAALABAAFAAYABoAGgAZABYAEwAPAAwACgAKAAsADgARABQAFwAZABoAGgAaABgAFgAUABIAEAAPAA8AEAARABQAFgAZABsAHAAdABwAGgAYABUAEgAQAA8ADwAQABMAFQAZABsAHgAeAB4AHAAZABUAEQAOAAwADAAOABEAFQAZABwAHgAeABwAGQAVABEADQALAAsACwAOABEAFAAXABkAGgAZABgAFQASAA4ADAAKAAkACgALAA0AEAASABQAFQAVABMAEgAPAA0ACgAJAAcABwAHAAgACgAMAA4AEAASABIAEQAPAAwACQAGAAMAAgACAAMABgAKAA0AEAASABIAEAANAAkABgACAAAAAAAAAAMABgAKAA0AEAARABEADwAMAAgABAABAAAAAAABAAQACAALAA4AEAAQAA8ADgALAAgABgAEAAMAAwAEAAYACAALAA0ADwAQABEAEAAPAA0ACwAIAAYABQAFAAYACAALAA4AEQATABUAFQATABEADgALAAkABwAGAAgACgAOABEAFQAYABkAGQAXABQAEAAMAAkACAAJAAsADgASABYAGQAbABsAGgAXABQAEQAOAAwADAANAA4AEQAUABcAGgAbABsAGgAZABYAFAARABAADwAPABAAEgAUABcAGQAaABsAGwAaABkAFgAUABEADwAOAA4AEAASABUAGAAbAB0AHQAcABoAFgATAA8ADQALAAwADgARABUAGAAbABwAHAAaABcAEwAQAAwACgAKAAsADQAQABQAFwAZABoAGQAXABQAEAANAAoACQAJAAoADAAOABEAEwAVABUAFQAUABEADwAMAAoACAAHAAcACQAKAA0ADwARABMAEwATABEADwAMAAkABgAEAAQABQAHAAoADQAQABIAEwATABEADgAKAAcABAACAAIAAwAGAAoADgARABMAFAASABAADAAIAAUAAwACAAMABQAIAAsADwARABMAEwARAA8ADAAJAAcABQAEAAUABwAJAAwADwARABIAEwASABEADwAMAAoACAAHAAcACAAKAAwADwASABQAFQAVABQAEgAQAA0ACgAIAAcACAAKAA0AEQAUABcAGQAZABcAFAARAA0ACgAJAAgACgAMABAAFAAXABkAGgAaABgAFQARAA4ACwAKAAoADAAOABIAFQAYABoAGgAZABcAFQASAA8ADQAMAAwADQAPABEAFAAWABgAGQAZABcAFQATABAADgAMAAsADAANAA8AEgAVABcAGQAZABgAFgATABAADQAKAAkACQALAA0AEQAUABcAGAAZABcAFQARAA4ACgAIAAcACAAKAA0AEAAUABYAFwAXABUAEgAPAAsACAAHAAYABwAJAAwADwASABQAFQAUABMAEAAOAAsACAAHAAYABwAIAAsADQAQABIAEwATABIAEAAOAAsACQAHAAYABgAHAAkACwAOABEAEwATABMAEQAPAAwACQAGAAUABQAGAAgADAAPABIAFAAVABQAEgAPAAsACAAGAAUABQAHAAoADQARABMAFQAVABQAEgAPAAwACQAHAAcABwAJAAwADwASABQAFQAVABQAEgAQAA4ACwAKAAkACQALAA0ADwASABQAFQAWABYAFQATABAADgAMAAoACgALAA0ADwASABUAFwAYABgAFwAUABEADgAMAAoACgALAA0AEAAUABcAGQAaABkAFwAVABEADgAMAAsACwAMAA8AEgAVABcAGQAZABgAFwAUABEADgAMAAsADAANAA8AEQAUABYAGAAYABcAFgAUABEADwANAAwACwAMAA4AEAASABQAFgAXABcAFgAUABEADwAMAAsACgAKAAwADgAQABMAFQAWABYAFQATABAADQAKAAgACAAIAAoADQAQABIAFQAVABUAFAARAA4ACwAJAAcABwAIAAoADAAPABIAEwAUABMAEgAQAA0ACgAIAAcABwAIAAkADAAOABAAEgASABIAEQAPAA0ACwAJAAcABwAHAAkACwANAA8AEQASABIAEgAQAA4ACwAJAAcABwAHAAgACgANABAAEgATABMAEwARAA4ADAAJAAgABwAHAAkACwAOABEAEwAUABQAEwARAA8ADAAKAAgACAAJAAoADQAQABIAFAAVABUAFAASABAADQALAAoACgAKAAwADgAQABIAFAAVABUAFAATABEADwANAAwACwALAAwADgAQABIAFAAWABYAFgAUABIAEAAOAAwACwALAAwADgAQABMAFQAXABcAFgAVABMAEAAOAAwACwALAAwADgARABMAFQAXABcAFgAUABIAEAANAAwACwALAA0ADwARABMAFQAWABYAFQATABEADwANAAwACwALAAwADgAQABIAFAAVABUAFAATABEADwANAAwACwALAAsADQAPABEAEgAUABQAFAATABEADwANAAsACgAJAAoADAAOABAAEgATABQAFAASABAADgAMAAoACQAJAAoACwANABAAEgATABMAEwARAA8ADQALAAkACQAJAAoACwANABAAEQASABMAEgARAA8ADQALAAoACQAJAAoACwANAA8AEQASABIAEgARABAADgAMAAsACgAJAAoACwANAA8AEQASABMAEwASABEADwANAAsACgAKAAoACwANABAAEgATABQAFAATABEADwANAAsACgAKAAsADAAOABEAEgAUABQAFAATABEAEAAOAAwACwALAAwADQAPABEAEwAUABQAFAATABIAEAAOAA0ADAAMAA0ADgAPABEAEwAUABUAFAAUABMAEQAPAA4ADQAMAA0ADgAPABEAEgAUABUAFQAUABMAEQAPAA4ADAAMAAwADQAPABEAEgAUABUAFQAUABIAEQAPAA0ADAAMAAwADQAPABAAEgATABQAFAATABIAEAAOAA0ADAALAAwADQAOABAAEQASABMAEwASABEADwAOAAwACwALAAsADAANAA8AEAARABIAEgASABEADwAOAAwACwALAAsADAANAA4AEAARABEAEgARABAADwAOAAwACwALAAsADAANAA4ADwARABEAEQARABAADwAOAA0ADAAMAAwADAANAA4AEAAQABEAEQAQABAADwAOAA0ADQAMAA0ADQAOAA8ADwAQABAAEAAQABAADwAOAA4ADQANAA0ADgAOAA8ADwAQABAAEAAQABAADwAPAA4ADgAOAA4ADgAPAA8ADwAQABAAEAAQABAADwAPAA8ADwAOAA4ADwAPAA8ADwAQABAAEAAQABAADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA==',
  clasico_mesa: 'UklGRkIYAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YR4YAAAVusGsqwghS1FVu1w9YP0lIDUqV38+tzHeSeLuo+lQCocTrDIlTlw0JlttHZrnar+vmnuh1JqKnmeXU5GHi56N0ppkx3cU0lUEZsptWHElbYFwcm4/cC1vYG4uaF9ZizsWMYw0UEPYUzxdBV3+UKc0IQqh4QHH0rdbrUSjZZn3kVuOCo9JlrSrw9m9FEE+j1FcWDNaz1tFX5xjfWYQZh9hLFehSjlC+kOWTqlaIGLwYq9bK0mNKZADoOKgyni4/KgFnPWSMo5LjauQO5uDsqHXJ/64GIomhy2OM4U7d0RZS7BNpEo3QxY76jdhPYdJLVZIXhdgwlpmTIwzTxMF82/XgMAyrQSe2pNijpuMG47Qk9mfN7MVypvdsOqG8yX8/wZeEyYeYSRDJb8iByG6JOAv1j/kTrJYA1ywWAdOWzsKIs8FAer8z7+4IaZ8mWqSmo8rkCmULJwLqIO1S8HxycLQMdjW4UbtS/iFAFUFkAi9DSkYlyjXO6lMq1dnXHNbBlUHSdE3cCLwCTDvBdTquxKqPJ8+msyZOJ0QpDKtf7YAvlzD3cdIzabUrN3w5gfvzPXe/OcGBRbHKX8+kE+zWjFgGWEiXpVXhU3TPwcukRce/enhs8qeuvSxfq/RsVu3Hb4CxOPHFcrxy9vOgdOg2VvgDecJ7tL2cQMQFWcqlT+UUM1b3WEBZCZjyl8MWqVR1kWgNakgmQhT8eTeQNMRzrvNENDK0jXUy9M50sLQdtC+0WbU+tdc3DLi5OoT+HgKoCDENvxIlVUEXYNgImGIX/BbKlaeTYNBdjFhHt0KHfow7kPnCOSE4s3gu9042RDUWM/Zy9TJJMmfyW/LT8951kzijfNJCWAg3zRRRG9OKlSeVphWd1QwUGNJmz/FMrMjQBSbBi38CPUf8OLr8Oaf4CfZYdE+ylrE47/IvAG7zLrEvNPBC8s72S3s6gEtFwspPDbzPgVEOUYDRoBDjj4SN0ctBCKmFo4MgARS/hj5nvPw7MDkdtvy0RfJdcFCu4G2QLO0sUyypbV8vHXHptYE6V78Og7vHP4nqy91NLo2pjZLNNAvnyl9Il4bERXhD3YL+wZ9AU76S/Hr5gvcj9EiyB3Arbn3tDOyrrHRsxG50cEZzjrdwe3n/UAMGBhSIRQojyzmLkIv6S1UKyIo9yQ8IvAfnx2NGvcVVQ+JBu77O/BP5PTYxc4yxpO/NLtbuUi6N75IxVPPvtt86VH3NwSODxgZxSCgJroqPS12LtAuxi68Ltcu6y5/LvYsuileJLsc+hKRBzD7nu6m4gHYTc8EyXXFzcQVxzPM2dNz3TnoVfMZ/g0I8hCjGA8fNiQ5KFUr4C0tMHEyojR8No43VzdoNWwxPSvjIpoY1Qw5AJLzuueE3ZXVUdDczSXO8dDe1WvcBOQi7FX0U/zlA+oKRRHsFvEbfSDLJAYpNi0xMZ40DzcWOFs3ojTLL9Uo4R86FV8JBv0F8TvmXd3c1t7SStHZ0SzU19dx3KPhLufp7Lfygfg1/ssDUQniDpkUfxp3IDQmSSs+L6wxSjLpMHct9Sd7IEMXsAxcAQf2futz4lbbVNZW0x7SV9Kr083Vh9i220rfOeOB5yDsH/GQ9of8EgMjCn8RwBhkH+gk4CgHKzcrZCmVJeEfdhilD+YF3Ps08o7pWeLH3NHYR9bn1G/UqNRw1bfWedi92o3d+eAX5f/pzO+F9hH+KgZeDiEW5xw/IuAlpSeGJ4wlyyFpHKQV2A2CBS39XfV47rToG+SP4Obd8tuR2rPZU9l82T3aqtvc3fPgD+VJ6qrwFfhDAMQIChGLGNIelSOrJgoouCfKJV8iph3jF3ERtwoZBOr9Wfh28zjvh+tN6H3lFuMk4b3f+N713tTfueHF5BTpqu5v9R79TwWCDS8V6BtdIV8l4CfiKHUosybEI9sfORsnFukQuQu3BvMBav0R+eX06PAs7cvp5+aj5CjjneIp4+/kB+h37Cjy4vhIAOwHVA8WFt8bfCDRI9sloiY8JskkcyJpH94b/hfqE7YPZwv6BmsCv/0E+Vb02++/6zPoZ+WJ48LiNuP75Bjoeuz08T74+/7EBTwMDxIEF/Ya1R2jH2wgSiBcH8UdphscGTYW+hJkD28LFgdiAmb9Qfgi8zzuyOn+5RHjLeF24ALh1eLk5QrqEu+09J76gAATBhoLbQ/xEp8VexeSGPoYyRgTGOQWQRUkE4QQVQ2TCUQFegBZ+w32z/Dd63LnyOMP4Wrf796l34LhauQ16K7slvGv9r77jQD2BN0IMAzsDhQRsRLNE28UlxQ+FFcT0RGfD7gMHwnkBCUAEPva9cHwBezj54/kL+Lb4JzgbOE249rlMekN7T7xl/Xv+SP+GQK/BQwJ+wuLDrgQgBLWE6oU6RR9FFUTZhGuDjkLHgeEAp39pPjX83Tvsuu76KzmkuVp5Sbmr+fo6a7s3+9a8wH3uvpv/g8CkQXpCBAM+g6XEdUTnBXRFl0XKRcpFlYUuBFgDm0KCAZmAcL8VPhU9O/wQ+5k7FXrD+uC65rsQO5c8NjyoPWh+M77Gv94AuAFQgmPDLAPihIAFfMWRRjhGLQYthfrFV0TJBBiDEII9wO2/6/7D/j29Hvyp/B57+vu8e5974Hw8PHA8+b1XPgY+xP+QgGXBP0HWwuRDn0R/BPuFTcXxReLF4kWxRRQEkcPywsFCCMETwCy/Gv5kPYw9E/y7/AL8J7vpO8X8PXwO/Lo8/n1avgy+0X+jQHxBE8IgwtnDtgQtxLuE20UMBQ5E5URVw+bDIIJLwbHAmz/OfxD+Zz2TPRa8sjwme/P7m3udu7v7tzvPvEW81/1DvgR+0/+qAH5BBoI6ApCDQ0POBC6EJAQwQ9dDnYMJgqJB7sE1QHy/iH8dPn39rT0svL58JPviO7i7art6e2m7uTvofHX83j2bPmY/Nn/CwMLBrgI9gqwDNgNaw5oDtkNygxOC3gJXQcPBaICJQCm/TH70fiS9oH0q/Ie8ejvGO+77tvuf++p8FbyevQD99r53/z0//QCwgVCCF4KBQwvDdkNBQ67DQYN8guNCuII/wbwBL4CdQAi/s/7jflr93z10vN/8pPxHfEo8bfxzPJd9F/2vPhc+yP+8gCuAzsGhAh4CgoMNQ31DU4ORA7cDR4NEQy7CiQJUwdQBSUD4ACQ/kX8FfoT+FT27fTv82XzWvPQ88L0KPbz9w76Y/zY/lQBwAMHBhcI4wliC48MZQ3lDRAO5g1qDZ0MggsdCnIIiwZxBDQC5v+Y/WL7WfmU9yX2HfWF9GT0u/SD9bL2OvgI+gr8Kf5RAHICeQRaBgkIfgmzCqILSAyhDKoMYQzFC9QKkwkGCDUGLgQAAr7/ff1T+1f5nPc19i31jvRb9JP0MPUn9mz38fil+nj8Wv4+ABcC2QN6BfEGNwhDCQ8KkgrICqoKNgpsCUwI3gYrBUADMAEN/+z84voD+WP3D/YS9XP0MvRP9MT0iPWS9tf3Svnh+o/8Sf4DALYBVgPYBDMGXQdLCPMITglWCQYJXwhjBxkGjATKAuQA7/77/B37aPnp9632vfUe9dD00/Qi9bn1j/ae9974RfrL+2j9EP+6AFsC6ANVBZQGmgdcCNMI9gjECDwIYgc/BtwESAOTAdD/Df5e/M/6b/lH+F/3ufZa9j/2aPbS9nn3WPhr+ar6D/yR/Sj/xwBkAvIDYwWpBrkHhwgLCT8JIQmyCPcH9wa8BVUE0AI6Aab/Hf6u/GP7Rfpa+ab4Lvjy9/L3MPip+Fz5RPpd+6H8Cf6J/xYBpAImBI0FzAbXB6MIKQllCVQJ+QhXCHcHYwYlBckDXQLsAIL/Kf7q/M372PoS+n35H/n5+A75Xvnn+ar6oPvD/A3+cv/mAF4CygMeBUwGSgcOCJEI0QjLCIII+wc6B0oGMgX9A7UCZAESAMv+k/11/Hb7nvry+Xf5Mvkm+VX5vvlh+jn7P/xs/bb+DgBsAb8C/QMZBQkGxQZIB48HmAdmB/sGXQaSBaEEkgNtAjkBAADJ/pr9ffx6+5j63flR+fj41/jw+EP5zvmO+nz7j/y//f7+QgB+AagCtAObBFQF3AUvBkwGNQbrBXIFzwQFBBwDGQIDAeL/vf6b/Yb8hfuh+uL5T/nt+MD4zPgQ+Yr5N/oP+wz8I/1K/nb/nQC1AbUClgNRBOIERQV5BX8FVgUBBYIE3gMXAzQCOQEvAB7/C/4B/Qj8Kfts+tj5c/lA+UP5e/nl+X/6Qfsm/CT9Mf5G/1gAXwFUAjAD7QOGBPgEQgVgBVQFHgW+BDcEjQPEAuEB6wDr/+j+6f36/CH8aPvV+m36Nfot+lf6r/oz+9z7pvyH/Xr+df9wAGUBTQIiA94DfQT6BFIFgwWMBWsFIgWyBB0EZwOXArIBwADK/9f+8f0f/Wn81vtq+yr7Ffst+3D72vto/BP91/2s/oz/cABSAS0C+QKxA1EE0wQ1BXIFiAV2BT0F3ARXBLID8QIaAjYBTQBm/4n+vv0L/Xj8CPy9+5v7oPvM+x38jvwd/cP9ff5E/xIA4gCvAXICJQPEA0kEsAT1BBUFDwXiBI8EGASBA9ACCgI1AVoAgf+w/u39QP2u/Dr86Pu5+677xvv/+1j8zfxb/f39sP5s/y0A7wCqAVoC9wJ+A+kDNQReBGIEQQT8A5UDEANxAr0B/AAzAGv/p/7w/Uv9vPxI/PD7uPug+6j7z/sU/Hb88fyB/SP+0v6J/0EA9gCjAT8CyAI3A4gDugPJA7UDgAMqA7gCLQKPAeMALgB5/8b+G/5//fb8gvwo/On7x/vC+9z7Evxk/ND8Uv3n/Yv+OP/p/5gAQAHbAWMC1QIrA2QDfgN3A1EDDQOuAjgCrgEXAXYA0v8u/5D+/f14/Qb9qfxl/Dv8LPw5/GP8qPwG/Xv9BP6b/j7/5v+MAC4BxAFKArsCFANSA3MDdwNeAyoD3AJ4AgICfAHtAFcAwf8t/6D+Hv6s/Uz9Av3Q/Lj8uvzX/A/9YP3H/UL+zf5i//7/mQAxAcABQAKuAgcDRwNuA3oDbANEAwUDsAJJAtMBUQHHADoArv8m/6b+M/7Q/YD9R/0l/R39Lv1Z/Zz99v1i/t7+Zf/y/4EADgGTAQwCdQLMAg0DOANLA0YDKQP2Aq4CVALqAXQB9ABvAOr/Zv/o/nX+Ef69/X79Vf1D/Uv9av2g/ez9Sv64/jD/sP8yALMALwGhAQYCWwKeAswC5QLpAtYCrwJzAiUCxwFcAecAagDs/27/9P6D/h/+yv2I/Vr9Q/1C/Vj9hP3D/RX+dv7h/lX/zf9DALcAJAGGAdoBHwJSAnICfgJ2AloCKgLoAZYBNwHMAFoA5P9t//r+jv4s/tn9lv1m/Uv9RP1T/Xb9rP3z/Uj+qf4S/4D/7/9cAMQAJQF6AcEB+QEgAjQCNgIkAgACyQGDAS8BzwBnAPv/jf8h/7v+Xv4O/sz9m/19/XL9e/2W/cP9AP5L/qL+Af9m/8//NQCaAPgATQGXAdIB/gEaAiMCGgL/AdMBlwFOAfgAmgA3ANL/bf8O/7X+aP4n/vb91f3F/cf92/3//TL+c/6//hX/cv/S/zMAkgDuAEEBiwHJAfgBGAInAiUCEQLtAboBeQEtAdcAfAAeAMH/Z/8S/8f+h/5U/i/+G/4W/iH+PP5l/pz+3v4q/37/1v8wAIoA4AAxAXkBtwHnAQkCHAIfAhEC8wHHAY4BSQH8AKgAUQD6/6T/U/8J/8n+lP5s/lL+R/5K/l3+ff6q/uL+Jf9w/8D/EgBmALcABAFKAYYBtwHaAfAB9gHtAdUBsAF+AUEB+wCuAF4ADAC7/27/Jv/m/rD+hv5n/lb+U/5e/nb+m/7L/gX/SP+R/97/KwB3AMEABAE/AW8BlAGsAbYBsgGgAYEBVgEhAeMAngBVAAkAvv91/zD/8f67/o/+bv5Z/lH+Vv5o/ob+sP7j/h//Yv+p//L/OQB/AMAA+gAqAVABawF5AXoBbwFXATQBBgHQAJMAUQAMAMf/g/9B/wX/0P6k/oH+av5e/l/+bP6F/qn+1/4N/0r/jP/Q/xMAVgCVAM0A/gAmAUMBVQFbAVUBRAEoAQMB1ACfAGQAJQDm/6b/aP8v//v+z/6s/pP+hf6C/ov+n/6+/ub+F/9O/4r/yv8JAEgAhAC7AOwAFAEzAUgBUgFRAUYBMQERAeoAuwCGAE0AEgDX/53/Zv8z/wj/5P7J/rn+s/63/sf+4P4D/y7/X/+W/9D/CgBFAH4AswDiAAoBKgFBAU4BUQFKAToBIAH+ANQApQBxADoAAgDL/5b/Zf85/xX/+f7l/tz+3f7n/vv+GP89/2n/mf/O/wMAOQBuAKAAzQD0ABUBLQE8AUIBPwEzAR0BAAHbALAAgABNABgA5f+x/4L/V/8y/xT///7z/u/+9v4F/xz/O/9h/4z/u//s/x0ATgB9AKgAzwDvAAgBGQEiASIBGQEIAe4AzgCoAHwATQAcAOv/uv+M/2L/Pv8f/wn/+v70/vb+Af8U/y7/T/91/57/y//5/yYAUwB9AKIAwwDdAPAA+wD+APgA6wDWALoAmABxAEYAGQDs/77/k/9q/0f/Kf8S/wH/+f75/gD/D/8l/0H/Y/+J/7L/3P8HADEAWgB/AJ8AugDOANwA4gDgANYAxgCuAJEAbgBIAB8A9v/L/6P/fP9a/z3/Jf8U/wr/B/8M/xf/Kv9C/2D/gv+o/9D/+f8gAEcAawCMAKcAvQDMANQA1QDPAMIArwCWAHgAVgAxAAoA5P++/5r/ef9c/0X/M/8n/yL/JP8t/zz/UP9r/4n/rP/Q//b/HABBAGQAgwCfALUAxgDQANMA0ADGALYAoQCGAGgARwAjAAAA3f+6/5v/fv9m/1T/R/9A/z//RP9Q/2H/eP+T/7H/0//2/xgAOwBdAHsAlgCsAL0AyQDOAM0AxgC5AKYAjwB0AFYANQAUAPP/0v+0/5j/gP9s/17/Vf9R/1T/XP9q/33/lf+w/87/7v8OAC4ATgBrAIUAmgCsALgAvgC/ALoAsACgAIwAdABZADsAHAD9/97/wP+l/43/ef9p/1//Wf9Z/1//av96/47/pv/B/97//P8ZADcAUgBrAIEAkgCfAKcAqgCnAJ8AkgCBAGwAUwA4ABwA///i/8b/q/+T/3//b/9j/1z/W/9e/2f/dP+F/5v/s//N/+n/BAAgADoAUgBoAHkAhwCQAJQAlACOAIQAdgBkAE4ANgAcAAEA5v/M/7L/nP+I/3f/a/9j/2D/Yv9o/3P/gv+V/6v/w//d//f/EAApAEEAVgBoAHYAgACGAIgAhQB9AHEAYgBPADoAIgAJAPH/2P/A/6r/l/+H/3r/cf9t/27/cv97/4j/mf+s/8L/2f/y/wkAIQA4AE0AXwBuAHkAgACDAIIAfABzAGYAVgBDAC4AFwAAAOn/0/++/6v/m/+O/4X/f/9+/4H/iP+T/6H/sv/G/9v/8v8HAB4ANABIAFkAaAB0AHwAgACBAH0AdgBrAF0ATAA5ACQADgD5/+T/0P+9/63/oP+W/5D/jf+P/5T/nP+o/7f/yP/b//D/BAAZAC0AQABRAGAAbAB1AHoAewB5AHQAagBeAE8APgArABcAAgDv/9v/yf+6/6z/ov+a/5f/lv+a/6D/qv+3/8b/1//p//z/DwAiADQARQBTAF8AaABuAHAAcABrAGQAWQBMADwAKwAYAAUA8//h/8//wP+y/6j/oP+b/5n/m/+g/6j/sv/A/8//3//x/wIAFAAlADUAQwBPAFkAXwBjAGMAYABaAFEARgA4ACgAGAAGAPX/5P/T/8T/t/+s/6T/nv+c/5z/oP+m/6//u//I/9f/5//4/wgAGQAoADYAQgBMAFMAVwBZAFcAUwBLAEIANgAoABkACQD5/+n/2v/L/77/s/+r/6X/of+h/6P/qP+w/7r/xv/U/+P/8/8BABEAIAAuADoARABLAFAAUwBSAE8ASgBBADcAKwAeAA8AAADy/+P/1v/J/77/tv+v/6v/qv+r/6//tv++/8n/1f/j//H/AAAOABwAKQA1AD8ARwBNAFAAUQBPAEoARAA7AC8AIwAWAAkA/f/w/+X/2//S/8v/x//E/8P/xf/I/83/1P/b/+T/7f/2/wAABwAQABcAHQAiACYAKAApACkAJwAkACAAHAAXABEADAAGAAEA/f/5//X/8v/w/+//7v/v//D/8f/z//X/9//6//z//v8AAAAAAQACAAIAAgABAAEAAAA=',
  canto: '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',
  red: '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mf+Y/5f/lv+V/5T/k/+S/5H/kP+P/47/jf+M/4v/iv+J/4n/iP+H/4b/hv+F/4T/hP+D/4L/gv+B/4H/gP+A/3//f/9//37/fv9+/33/ff99/3z/fP98/3z/fP98/3z/fP98/3z/fP98/3z/fP98/3z/fP99/33/ff99/37/fv9+/3//f/+A/4D/gf+B/4L/gv+D/4P/hP+E/4X/hv+G/4f/iP+I/4n/iv+L/4v/jP+N/47/j/+Q/5D/kf+S/5P/lP+V/5b/l/+Y/5n/mv+b/5z/nf+e/5//oP+h/6L/o/+k/6X/pv+n/6j/qf+q/6v/rP+t/67/r/+w/7H/sv+z/7X/tv+3/7j/uf+6/7v/vP+9/77/v//A/8D/wf/C/8P/xP/F/8b/x//I/8n/yv/K/8v/zP/N/87/zv/P/9D/0f/R/9L/0//T/9T/1f/V/9b/1//X/9j/2P/Z/9n/2v/a/9v/2//b/9z/3P/d/93/3f/e/97/3v/e/9//3//f/9//3//f/+D/4P/g/+D/4P/g/+D/4P/g/+D/4P/g/9//3//f/9//3//f/97/3v/e/97/3f/d/93/3P/c/9z/2//b/9v/2v/a/9n/2f/Y/9j/1//X/9b/1v/V/9X/1P/U/9P/0v/S/9H/0P/Q/8//zv/O/83/zP/M/8v/yv/K/8n/yP/H/8f/xv/F/8X/xP/D/8L/wf/B/8D/v/++/77/vf+8/7v/u/+6/7n/uP+4/7f/tv+1/7X/tP+z/7L/sv+x/7D/r/+v/67/rf+t/6z/q/+q/6r/qf+o/6j/p/+n/6b/pf+l/6T/pP+j/6L/ov+h/6H/oP+g/5//n/+e/57/nf+d/5z/nP+c/5v/m/+a/5r/mv+Z/5n/mf+Y/5j/mP+Y/5f/l/+X/5f/l/+W/5b/lv+W/5b/lv+W/5b/lv+W/5X/lf+V/5X/lf+V/5b/lv+W/5b/lv+W/5b/lv+W/5f/l/+X/5f/l/+Y/5j/mP+Y/5n/mf+Z/5n/mv+a/5r/m/+b/5v/nP+c/53/nf+d/57/nv+f/5//oP+g/6D/of+h/6L/ov+j/6P/pP+k/6X/pf+m/6b/p/+o/6j/qf+p/6r/qv+r/6v/rP+t/63/rv+u/6//r/+w/7H/sf+y/7L/s/+z/7T/tf+1/7b/tv+3/7f/uP+4/7n/uv+6/7v/u/+8/7z/vf+9/77/vv+//7//wP/A/8H/wf/C/8L/wv/D/8P/xP/E/8X/xf/F/8b/xv/G/8f/x//H/8j/yP/I/8n/yf/J/8r/yv/K/8r/y//L/8v/y//L/8z/zP/M/8z/zP/M/8z/zf/N/83/zf/N/83/zf/N/83/zf/N/83/zf/N/83/zf/N/83/zf/N/83/zf/M/8z/zP/M/8z/zP/M/8v/y//L/8v/y//K/8r/yv/K/8n/yf/J/8n/yP/I/8j/x//H/8f/xv/G/8b/xf/F/8X/xP/E/8T/w//D/8L/wv/C/8H/wf/A/8D/wP+//7//vv++/77/vf+9/7z/vP+7/7v/uv+6/7r/uf+5/7j/uP+3/7f/t/+2/7b/tf+1/7T/tP+z/7P/s/+y/7L/sf+x/7H/sP+w/6//r/+v/67/rv+t/63/rf+s/6z/rP+r/6v/q/+q/6r/qv+p/6n/qf+o/6j/qP+n/6f/p/+n/6b/pv+m/6b/pf+l/6X/pf+l/6X/pP+k/6T/pP+k/6T/o/+j/6P/o/+j/6P/o/+j/6P/o/+j/6P/o/+j/6P/o/+j/6P/o/+j/6P/o/+j/6P/o/+j/6P/o/+j/6P/o/+k/6T/pP+k/6T/pP+k/6X/pf+l/6X/pf+m/6b/pv+m/6b/p/+n/6f/p/+o/6j/qP+o/6n/qf+p/6r/qv+q/6r/q/+r/6v/rP+s/6z/rf+t/63/rv+u/67/r/+v/6//sP+w/7D/sf+x/7H/sv+y/7L/s/+z/7P/tP+0/7T/tf+1/7X/tv+2/7b/t/+3/7f/uP+4/7j/uf+5/7n/uf+6/7r/uv+7/7v/u/+8/7z/vP+8/73/vf+9/73/vv++/77/vv+//7//v/+//7//wP/A/8D/wP/A/8H/wf/B/8H/wf/B/8L/wv/C/8L/wv/C/8L/wv/C/8P/w//D/8P/w//D/8P/w//D/8P/w//D/8P/w//D/8P/w//D/8P/w//D/8P/w//D/8P/w//D/8P/wv/C/8L/wv/C/8L/wv/C/8L/wf/B/8H/wf/B/8H/wf/A/8D/wP/A/8D/wP+//7//v/+//7//vv++/77/vv++/73/vf+9/73/vP+8/7z/vP+7/7v/u/+7/7v/uv+6/7r/uv+5/7n/uf+5/7j/uP+4/7j/t/+3/7f/tv+2/7b/tv+1/7X/tf+1/7T/tP+0/7T/tP+z/7P/s/+z/7L/sv+y/7L/sf+x/7H/sf+x/7D/sP+w/7D/sP+v/6//r/+v/6//rv+u/67/rv+u/67/rf+t/63/rf+t/63/rf+t/63/rP+s/6z/rP+s/6z/rP+s/6z/rP+s/6z/rP+s/6z/rP+s/63/rf+t/63/rf+t/63/rf+t/63/rf+t/63/rf+u/67/rv+u/67/rv+u/67/rv+u/6//r/+v/6//r/+v/6//r/+w/7D/sP+w/7D/sP+w/7D/sf+x/7H/sf+x/7H/sf+x/7L/sv+y/7L/sv+y/7L/sv+z/7P/s/+z/7P/s/+z/7P/s/+0/7T/tP+0/7T/tP+0/7T/tP+0/7T/tP+0/7X/tf+1/7X/tf+1/7X/tf+1/7X/tf+1/7X/tf+1/7X/tf+1/7X/tf+1/7X/tf+1/7X/tf+1/7X/tf+1/7X/tf+1/w==',
  suelo: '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BgAFAAUABAAEAAMAAwACAAIAAQAAAAAAAAD//////v/9//z//P/7//r/+f/4//f/9v/1//T/8//y//H/8P/v/+7/7f/s/+v/6f/o/+f/5v/k/+P/4v/h/9//3v/d/9v/2v/Z/9f/1v/U/9P/0v/Q/8//zf/M/8r/yf/H/8b/xP/D/8H/v/++/7z/u/+5/7j/tv+0/7P/sf+v/67/rP+r/6n/p/+m/6T/ov+h/5//nf+c/5r/mP+X/5X/k/+S/5D/jv+N/4v/if+I/4b/hP+D/4H/f/9+/3z/ev95/3f/df90/3L/cf9v/23/bP9q/2n/Z/9m/2T/Y/9h/1//Xv9c/1v/Wf9Y/1f/Vf9U/1L/Uf9P/07/Tf9L/0r/Sf9H/0b/Rf9D/0L/Qf8//z7/Pf88/zv/Of84/zf/Nv81/zT/M/8y/zH/L/8u/y3/LP8r/yv/Kv8p/yj/J/8m/yX/JP8j/yP/Iv8h/yD/IP8f/x7/Hv8d/xz/HP8b/xv/Gv8Z/xn/GP8Y/xf/F/8X/xb/Fv8V/xX/Ff8U/xT/FP8U/xP/E/8T/xP/E/8T/xL/Ev8S/xL/Ev8S/xL/Ev8S/xL/Ev8T/xP/E/8T/xP/E/8U/xT/FP8U/xX/Ff8V/xb/Fv8W/xf/F/8Y/xj/Gf8Z/xr/Gv8b/xv/HP8c/x3/Hv8e/x//IP8g/yH/Iv8j/yP/JP8l/yb/J/8n/yj/Kf8q/yv/LP8t/y7/L/8w/zH/Mv8z/zT/Nf82/zf/OP85/zr/O/88/z3/Pv9A/0H/Qv9D/0T/Rf9H/0j/Sf9K/0z/Tf9O/0//UP9S/1P/VP9W/1f/WP9Z/1v/XP9d/1//YP9h/2P/ZP9l/2f/aP9p/2v/bP9t/2//cP9x/3P/dP91/3f/eP95/3v/fP99/3//gP+B/4P/hP+F/4f/iP+J/4r/jP+N/47/kP+R/5L/k/+V/5b/l/+Y/5n/m/+c/53/nv+f/6H/ov+j/6T/pf+m/6f/qP+q/6v/rP+t/67/r/+w/7H/sv+z/7T/tf+2/7f/t/+4/7n/uv+7/7z/vf+9/77/v//A/8H/wf/C/8P/w//E/8X/xf/G/8f/x//I/8j/yf/J/8r/yv/L/8v/zP/M/83/zf/N/87/zv/O/8//z//P/8//0P/Q/9D/0P/Q/9H/0f/R/9H/0f/R/9H/0f/R/9H/0f/R/9H/0f/R/9H/0P/Q/9D/0P/Q/8//z//P/8//zv/O/87/zf/N/83/zP/M/8v/y//K/8r/yv/J/8j/yP/H/8f/xv/G/8X/xP/E/8P/w//C/8H/wP/A/7//vv++/73/vP+7/7r/uv+5/7j/t/+2/7X/tf+0/7P/sv+x/7D/r/+u/63/rP+r/6r/qf+o/6f/pv+l/6T/o/+i/6H/oP+f/57/nf+c/5v/mv+Z/5j/l/+W/5T/k/+S/5H/kP+P/47/jf+M/4v/if+I/4f/hv+F/4T/g/+C/4H/gP9+/33/fP97/3r/ef94/3f/dv91/3T/c/9y/3D/b/9u/23/bP9r/2r/af9o/2f/Zv9l/2T/Y/9i/2H/YP9g/1//Xv9d/1z/W/9a/1n/WP9X/1f/Vv9V/1T/U/9S/1L/Uf9Q/0//T/9O/03/TP9M/0v/Sv9K/0n/SP9I/0f/R/9G/0X/Rf9E/0T/Q/9D/0L/Qv9B/0H/QP9A/z//P/8//z7/Pv8+/z3/Pf89/zz/PP88/zz/O/87/zv/O/86/zr/Ov86/zr/Ov86/zr/Of85/zn/Of85/zn/Of85/zn/Of85/zr/Ov86/zr/Ov86/zr/Ov87/zv/O/87/zv/PP88/zz/Pf89/z3/Pf8+/z7/Pv8//z//QP9A/0D/Qf9B/0L/Qv9D/0P/RP9E/0T/Rf9G/0b/R/9H/0j/SP9J/0n/Sv9L/0v/TP9M/03/Tv9O/0//UP9Q/1H/Uv9S/1P/VP9U/1X/Vv9X/1f/WP9Z/1n/Wv9b/1z/XP9d/17/X/9g/2D/Yf9i/2P/Y/9k/2X/Zv9n/2f/aP9p/2r/a/9r/2z/bf9u/2//b/9w/3H/cv9z/3P/dP91/3b/dv93/3j/ef96/3r/e/98/33/fv9+/3//gP+B/4H/gv+D/4T/hP+F/4b/h/+H/4j/if+J/4r/i/+M/4z/jf+O/47/j/+Q/5D/kf+S/5L/k/+T/5T/lf+V/5b/lv+X/5j/mP+Z/5n/mv+a/5v/m/+c/5z/nf+d/57/nv+f/5//oP+g/6H/of+i/6L/ov+j/6P/o/+k/6T/pf+l/6X/pv+m/6b/pv+n/6f/p/+n/6j/qP+o/6j/qf+p/6n/qf+p/6r/qv+q/6r/qv+q/6r/qv+q/6v/q/+r/6v/q/+r/6v/q/+r/6v/q/+r/6v/q/+r/6v/q/+q/6r/qv+q/6r/qv+q/6r/qv+p/6n/qf+p/6n/qf+o/6j/qP+o/6f/p/+n/6f/pv+m/6b/pv+l/6X/pP+k/6P/ov+i/6H/of+g/5//n/+e/53/nf+c/5v/m/+a/5r/mf+Y/5j/l/+W/5b/lf+V/5T/k/+T/5L/kv+R/5D/kP+P/4//jv+N/43/jP+M/4v/i/+K/4r/if+J/4j/iP+H/4f/hv+G/4X/hf+E/4T/g/+D/4P/gv+C/4H/gf+B/4D/gP+A/3//f/9//37/fv9+/33/ff99/33/fP98/3z/fP97/3v/e/97/3v/ev96/3r/ev96/3r/ev95/3n/ef95/3n/ef95/3n/ef95/3n/ef95/3n/ef95/3n/ef95/3n/ef95/3n/ef96/3r/ev96/3r/ev96/3r/e/97/3v/e/97/w==',
};
/* PP_SFX_REALES-FIN */
















const VOICE_ACH = {
  es: {
    'primera victoria': 'ach_primera',
    'en racha': 'ach_racha',
    'gigante': 'ach_gigante',
    'maratonista': 'ach_maraton',
    'superviviente': 'ach_superviv',
    'saque directo': 'ach_aces',
  },
  en: {
    'first victory': 'ach_primera',
    'on a roll': 'ach_racha',
    'giant': 'ach_gigante',
    'marathoner': 'ach_maraton',
    'survivor': 'ach_superviv',
    'ace serve': 'ach_aces',
  },
};
const VOICE_NUM = {};
for (let vi = 0; vi <= 29; vi++) VOICE_NUM[vi] = `n${vi}`;
VOICE_NUM[30] = 'n30'; VOICE_NUM[40] = 'n40'; VOICE_NUM[50] = 'n50';
VOICE_NUM[60] = 'n60'; VOICE_NUM[70] = 'n70'; VOICE_NUM[80] = 'n80';
VOICE_NUM[90] = 'n90';

/** Número 0-99 -> fragmentos. v2.27: por idioma — castellano con 'y'
 *  (treinta y cinco), inglés sin ella (thirty five). */
function voiceNumPlan(n, lang) {
  n = Math.floor(Number(n));
  if (!Number.isFinite(n) || n < 0 || n > 99) return null;
  if (VOICE_NUM[n]) return [VOICE_NUM[n]];
  const d = Math.floor(n / 10) * 10;
  const u = n % 10;
  if (!VOICE_NUM[d] || !VOICE_NUM[u]) return null;
  return (lang === 'en') ? [VOICE_NUM[d], VOICE_NUM[u]] : [VOICE_NUM[d], 'y', VOICE_NUM[u]];
}

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    // C2 (r129): el banco de voz llega EXTERNO (assets/audio/voz_*.json);
    // cuando aterrice, recarga en caliente la megafonía.
    try { window.addEventListener('pp-voz-lista', () => this.reloadVoice()); } catch (e) { /* */ }
    // r62 · MUESTRAS SFX REALES: AudioBuffers decodificados de
    // PP_SFX_REALES_B64. SON2b · se re-decodifican SIEMPRE que cambie el
    // contexto (_wire es el único camino): en la Quest la salida de audio
    // muda al entrar en inmersivo y un AudioBuffer del contexto anterior
    // puede quedar MUDO aunque el nuevo contexto suene. Hasta que estén,
    // los métodos de golpe/bote/red/suelo suenan por la síntesis.
    this._sfxBufs = null;
    this._sfxBufsCtx = null;   // contexto donde nacieron los buffers vigentes
    this._sfxLoading = false;
    this._wdAcc = 0;
    this._wdFails = 0;
    this._lastRebuild = 0;
    this.hadGesture = false;   // ya hubo gesto de usuario (clic, gatillo XR…)
    this.rebuilds = 0;
    this.xrActive = false;     // sesión XR inmersiva activa (lo marca el juego)
    // v2.31 · ¿hay ya un contexto CONFIRMADO dentro del casco? Un contexto
    // creado fuera de la sesión puede quedar 'running' pero MUDO en VR (la
    // Quest cambia el dispositivo de salida al entrar en inmersivo). Los
    // rescates antiguos solo actuaban si el estado NO era 'running': un
    // 'running'-pero-mudo nunca se reemplazaba -> silencio total y eterno.
    this.vrBound = false;
    this.ambWanted = false;    // v2.31: el murmullo debe seguir tras un swap de contexto
    this._lastAlive = 0;
    this._lastCT = -1;         // último currentTime medido (watchdog)
    this._ctAdvanced = true;   // ¿el reloj de audio avanza? (estado 'running' vivo)
    this._ctStalls = 0;        // ticks consecutivos con el reloj congelado
    // --- ambiente de torneo (v2.11) ---
    this.ambience = true;      // murmullo + aplausos + megafonía
    try { this.ambience = localStorage.getItem('ppxr_amb_v1') !== '0'; } catch { /* */ }
    // --- v2.22 · MEGÁFONO del marcador: conmutador propio e independiente ---
    // (chime + voz del narrador). Difiere del ambiente: puedes tener el
    // pabellón en silencio pero con el marcador hablando, o al revés.
    this.voice = true;
    try { this.voice = localStorage.getItem('ppxr_voz_v1') !== '0'; } catch { /* */ }
    this._amb = null;          // nodos del murmullo en marcha
    this._ambBuffer = null;    // buffer de ruido "grumoso" reutilizable
    this._lastOhh = 0;
    this._lastAnnounce = 0;
    // v2.20: banco de voz (AudioBuffer por fragmento, válido SOLO en su ctx)
    this.vb = null;
    this.vbGain = null;
    this.vbCtx = null;
    // v2.22: recorte de silencios [t0, t1] por fragmento (Piper deja cabecera
    // y cola silenciosas que, sumadas a los gaps, creaban pausas artificiales
    // — el "corte" antes de la segunda cifra del marcador).
    this.vbTrim = null;
    // v2.23: duración de la última locución compuesta (para el ducking)
    this._voiceDur = 0;
    // v2.29 · MÚSICA DE FONDO EN VR (menú principal): el mismo tema de la
    // portada (star) decodificado a AudioBuffer y en bucle por WebAudio —
    // así sobrevive a los re-vínculos de contexto y suena por el altavoz del
    // casco. Respeta la MISMA preferencia que el botón 🔊 de la portada.
    this.musicOn = true;
    try { this.musicOn = localStorage.getItem('pp_music') !== '0'; } catch { /* */ }
    this.musicWanted = false;   // ¿el juego la pide ahora? (menú abierto)
    this.musicPlaying = false;
    this._musicBuf = null;
    this._musicSrc = null;
    this._musicGain = null;
    this._musicLoading = false;
    this._musicCtx = null;   // v2.31: solo informativo (el buffer sirve para cualquier ctx)
    // v2.36 · BANDA SONORA DEL CAMPEONATO: pista propia (manifest "music"
    // del campeonato) que suena BAJITA y en bucle SOLO mientras dura la
    // partida arcade. Volumen y silencio persistentes e independientes de
    // la música del menú (pp_arcade_vol / pp_arcade_mute).
    this.arcWanted = false;
    this.arcPlaying = false;
    this._arcBuf = null;
    this._arcSrc = null;
    this._arcGain = null;
    this._arcLoading = false;
    this._arcDucked = false; // v2.37: silenciada por el MENÚ abierto
    this.arcVol = CONFIG_AUDIO.canales.locutor;   // r59: fábrica de la tabla (el usuario manda después)
    this.arcMute = false;
    try {
      const v = parseFloat(localStorage.getItem('pp_arcade_vol'));
      if (Number.isFinite(v)) this.arcVol = Math.min(1, Math.max(0, v));
      this.arcMute = localStorage.getItem('pp_arcade_mute') === '1';
    } catch { /* */ }
    // r32 (v3.6.128) · MÚSICA AMBIENTAL DEL SALÓN: cada salón con música
    // (neón/arcade.mp3 · observatorio/observatorio.mp3 · dojo/dojo.mp3 —
    // pistas del dueño, campo `musica` de HALL_VARIANTES en c02) suena en
    // bucle MIENTRAS EL SALÓN ESTÉ ABIERTO (enterHall→exitHall). PRIORIDAD
    // del dueño: «cuando en el Hall tenemos activada su música no sonará
    // ninguna otra en esta estancia (por ejemplo la del Menú…)» — el canal
    // hall es el de mayor rango del INVARIANTE UNA MELODÍA: al arrancar
    // RETIRA la música del menú y mientras `hallWanted` viva, startMusic()
    // ni la deja nacer. El ICONO de la pared frontal del salón (c08/c12)
    // la silencia: hallMute persistente (pp_hallmus, sin tocar el volumen)
    // — silenciado el salón, el menú recupera SU música si la quería.
    this.hallWanted = false;   // ¿el salón ABIERTO pide su pista ahora?
    this.hallPlaying = false;
    this.hallMute = false;     // icono de la pared (persistente)
    try { this.hallMute = localStorage.getItem('pp_hallmus') === '1'; } catch { /* */ }
    this._hallSinMute = false; // r160: la sala ARCANO suena aunque el salón esté mudo
    // v3.11.3-AVT4 · fase 227 · MUTE DE LA MÚSICA EN PARTIDA (dueño):
    // conmutador pequeño en una esquina superior del HUD de partida.
    // TRANSITORIO por diseño: silencia lo que suena en la partida y al
    // salir de ella el juego lo libera — NO toca preferencias (musicOn,
    // hallMute) ni persistencia; cada partida nace con él apagado.
    // r232/SYNC1: la placa de la pared lo usa como PARO INMEDIATO del
    // aire (el clic se OYE) — la preferencia global vive en hallMute.
    this.musMutePartida = false;
    // r232/SYNC1 · el mute TRANSITORIO de la voz (fase 231) se RETIRA:
    // el dueño manda que la placa de la voz SEA el ajuste global («el
    // mismo efecto que cambiarlo en ajustes… deben estar sincronizados»)
    // — el megáfono obedece a audio.voice (ppxr_voz_v1) y su corte en
    // vuelo vive en setVoice (speechSynthesis.cancel).
    this._hallUrl = null;      // pista ACTIVA (cambia al cambiar de salón)
    this._hallBufs = {};       // caché de buffers por URL (máx. 3 salones)
    // v3.6.142 · FASE 144 · orden LRU de la caché (la expulsión era una
    // promesa del comentario, no código: 5 salones retenidos para siempre)
    this._hallBufsLRU = [];
    this._hallSrc = null;
    this._hallGain = null;
    this._hallLoading = null;  // URL en vuelo (evita fetch doble)
    // r95 · VOLÚMENES SEPARADOS (petición del dueño: «incorporar Volumen
    // separado música/efectos en AJUSTES»): dos canales PERSISTENTES e
    // independientes. musicVol escala la música del menú Y la BSO de los
    // campeonatos; fxVol escala el BUS de efectos (golpes, botes, canto,
    // red, suelo, rival, UI, fanfarria). La voz del megáfono y el ambiente
    // conservan SUS canales propios (no son ni música ni efectos).
    this.musicVol = CONFIG_AUDIO.canales.musica;   // r59: fábrica de la tabla
    this.fxVol = CONFIG_AUDIO.canales.efectos;
    try {
      const mv = parseFloat(localStorage.getItem('pp_musicvol'));
      if (Number.isFinite(mv)) this.musicVol = Math.min(1, Math.max(0, mv));
      const fv = parseFloat(localStorage.getItem('pp_fxvol'));
      if (Number.isFinite(fv)) this.fxVol = Math.min(1, Math.max(0, fv));
    } catch { /* */ }
    // El sensor de proximidad de la Quest suspende la pestaña al ajustar el
    // visor; al volver, el contexto de audio queda a veces suspendido.
    // Al recuperar visibilidad: rescate SUAVE (resume + recrear solo si el
    // contexto no arranca; nunca destruye uno sano).
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        this.hadGesture = true;
        this.kick();
      }
    });
    // RECUPERACIÓN DEL FOCO DE LA VENTANA: al volver de la interfaz del
    // sistema (Quest Link / menú universal) el navegador puede dejar el
    // contexto suspendido o con la salida re-enrutada. Rescate suave + blip
    // de confirmación: si el usuario OYE el blip al enfocar la ventana, la
    // salida funciona; si no, el chip en pared dirá si el contexto vive.
    window.addEventListener('focus', () => {
      this.hadGesture = true;
      this.kick();
      if (this.ctx && this.ctx.state === 'running' && this.xrActive) {
        this.blipAlive();
      }
    });
    // CUALQUIER toque en la página (menú 2D, dificultad, HUD…) es un gesto
    // válido para reactivar el audio: vía de rescate principal fuera de VR.
    const gesture = () => { this.hadGesture = true; this.kick(); };
    document.addEventListener('pointerdown', gesture, { passive: true });
    document.addEventListener('click', gesture, { passive: true });
  }

  /** SON5 · fase 294 · CURVA DEL TECHO SUAVE (soft-clipper determinista):
   *  identidad EXACTA hasta rodilla (0.75), arriba techo exponencial a
   *  0.995. HISTORIA: la salida usaba un DynamicsCompressor (umbral −16,
   *  ratio 5) «para que los golpes se oyeran en el visor» — pero la
   *  detección de Chrome ve el CLICK del bote y le aplica la reducción de
   *  régimen AL BUFFER ENTERO: −13 dB medidos en render offline con
   *  CUALQUIER configuración de umbral/knee/ratio (el compresor era el
   *  SECUESTRADOR SILENCIOSO que mantenía el bote «imperceptible» desde
   *  r62 pese a subir su ganancia en SON4). El WaveShaper NO detecta nada:
   *  cada muestra pasa por la curva — cero distorsión bajo la rodilla,
   *  techo a prueba de sumas (bote 0.92 + pala 0.61 + música) y con el
   *  slider de calibración a 2.5×. */
  _techoCurva() {
    const n = 4096;
    const curva = new Float32Array(n);
    const rodilla = CONFIG_AUDIO.buses.techo.rodilla;
    const techo = CONFIG_AUDIO.buses.techo.techo;
    const tau = CONFIG_AUDIO.buses.techo.tau;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;        // −1..1
      const a = Math.abs(x);
      let y;
      if (a <= rodilla) {
        y = a;
      } else {
        y = rodilla + (techo - rodilla) * (1 - Math.exp(-(a - rodilla) / tau));
        if (y > techo) y = techo;
      }
      curva[i] = (x < 0 ? -1 : 1) * y;
    }
    return curva;
  }

  /** Cablea el grafo de salida (master -> techo suave -> destino) y el
   *  buffer de ruido SOBRE un contexto dado. */
  _wire(ctx) {
    this.master = ctx.createGain();
    this.master.gain.value = CONFIG_AUDIO.buses.master;   // r59: dato
    // SON5 · techo SUAVE (WaveShaper) en vez del compresor — ver
    // _techoCurva(): el DynamicsCompressor aplastaba el bote −13 dB
    const shaper = ctx.createWaveShaper();
    shaper.curve = this._techoCurva();
    shaper.oversample = '2x';
    this.master.connect(shaper);
    shaper.connect(ctx.destination);
    // v2.23 · BUS del ambiente (murmullo, aplausos, "ohh"): se agrupa para
    // poder AGACHARLO (ducking) mientras el megáfono dice las cifras — los
    // números se oyen por ENCIMA del pabellón, sin ruido de fondo.
    this.ambBus = ctx.createGain();
    this.ambBus.gain.value = CONFIG_AUDIO.buses.ambiente;   // r59: dato
    this.ambBus.connect(this.master);
    // r95 · BUS de EFECTOS: todo lo que sale por panNode (playOsc/playNoise,
    // muestras reales, rival, fanfarria) pasa por aquí — el canal de volumen
    // «efectos» del menú lo escala EN VIVO sin tocar voz ni ambiente.
    this.fxBus = ctx.createGain();
    this.fxBus.gain.value = Math.max(0.0001, this.fxVol);
    // SON6 · fase 295 · FILTRO DE PRESENCIA «MODO VISOR» (SON6-4): un
    // peaking SUAVE en la banda 2-5 kHz donde los altavoces laterales de
    // Quest 3 son más eficientes — fuerza perceptual REAL (+3 dB en 3.2 kHz)
    // sin subir picos que el visor ni siquiera reproduce (la lección SON5:
    // la energía ~11 kHz no la reproduce NINGÚN altavoz de casco). Todo el
    // bus de efectos lo hereda (bote, pala, canto, red, fanfarria). Datos
    // en CONFIG_AUDIO.buses.presencia (activo por defecto, apagable).
    this._fxPresencia = null;
    try {
      const PR = CONFIG_AUDIO.buses.presencia;
      if (PR && PR.activo) {
        const pres = ctx.createBiquadFilter();
        pres.type = 'peaking';
        pres.frequency.value = PR.frec;
        pres.gain.value = PR.gananciaDb;
        pres.Q.value = PR.q;
        this.fxBus.connect(pres);
        pres.connect(this.master);
        this._fxPresencia = pres;
      } else {
        this.fxBus.connect(this.master);
      }
    } catch (eP) {
      // rescate: sin filtro el bus SIEMPRE llega al master
      try { this.fxBus.connect(this.master); } catch (eQ) { /* */ }
    }
    // AAA-1 · envío paralelo de reflexiones tempranas por sala (SON7/SON8 intacto:
    // la vía seca StereoPannerNode jamás se atenúa por Z)
    this._revFilter = null;
    this._revConvolver = null;
    this._revGain = null;
    this._revActiveKey = '';
    try {
      if (typeof ctx.createConvolver === 'function' && typeof ctx.createBiquadFilter === 'function') {
        const revF = ctx.createBiquadFilter();
        revF.type = 'lowpass';
        revF.frequency.value = 4200;
        revF.Q.value = 0.6;
        const revC = ctx.createConvolver();
        revC.normalize = true;
        const revG = ctx.createGain();
        revG.gain.value = 0.0001;
        this.fxBus.connect(revF);
        revF.connect(revC);
        revC.connect(revG);
        revG.connect(this.master);
        this._revFilter = revF;
        this._revConvolver = revC;
        this._revGain = revG;
        this._applyArenaAcoustics();
      }
    } catch (eRev) {
      this._revFilter = null;
      this._revConvolver = null;
      this._revGain = null;
    }
    const len = Math.floor(ctx.sampleRate * 0.25);
    this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    // v2.20: (re)cargar el banco de voz para este contexto (asíncrono)
    this._loadVoice(ctx);
    // v2.29: (re)cargar la música para este contexto y reanudarla si toca
    this._loadMusic(ctx);
    // v2.36: (re)cargar la BSO del campeonato y reanudarla si tocaba
    this._loadArcMusic();
    // r62/SON2b: (re)cargar las muestras reales de golpe/bote/canto/red/
    // suelo — se re-decodifican en el contexto ACTIVO si llegó nuevo
    // (creación inicial o adopción de tryFreshRunning: mismo _wire)
    this._loadSfxReales(ctx);
  }

  /* ---------- v2.29 · MÚSICA DE FONDO EN VR (menú principal) ----------
   * La pista de la portada (star, data URL audio/ogg incrustado) se
   * decodifica al contexto ACTIVO y suena en bucle mientras el menú esté
   * abierto, con fundidos suaves. Al re-vincular el audio (entrada/salida
   * de VR, rescate del watchdog) el _wire() la recarga y la reanuda sola.
   * Preferencia compartida con el botón 🔊 de la portada (pp_music). */

  /** v2.31 · INICIO DE SESIÓN INMERSIVA: marca XR activa y re-apunta la
   *  salida del contexto vigente al dispositivo por defecto (el casco). */
  markVRStart() {
    this.xrActive = true;
    this.nudgeSink();
  }

  /** v2.31 · Re-liga el contexto a la SALIDA POR DEFECTO ACTUAL. Al entrar
   *  en VR la Quest cambia el dispositivo de audio; un contexto creado antes
   *  puede quedar anclado a la salida 2D (sigue 'running' pero MUDO).
   *  setSinkId('') re-apunta al dispositivo vigente (el casco) SIN necesitar
   *  gesto ni recrear nada. Si no está soportado, no hace nada. */
  nudgeSink() {
    try {
      if (this.ctx && this.ctx.state === 'running' &&
          typeof this.ctx.setSinkId === 'function') {
        const p = this.ctx.setSinkId('');
        if (p && p.catch) p.catch(() => { /* sin efecto */ });
        console.info("[Audio] setSinkId('') — salida re-apuntada al dispositivo por defecto");
      }
    } catch { /* no soportado: sin efecto */ }
  }

  /** v2.31 · GESTO XR (gatillo/grip/input conectado): activación de usuario
   *  garantizada DENTRO de la sesión. Si el audio aún no está confirmado en
   *  el casco (vrBound) se RE-CREA el contexto aquí aunque el actual diga
   *  'running': uno nacido fuera de la sesión puede estar 'running' y ser
   *  mudo; uno nacido en el gesto nace 'running' y ligado al casco. */
  gestureKick() {
    this.hadGesture = true;
    this.ensure();
    if (this.xrActive && !this.vrBound) {
      this.rebind('gesto XR: contexto re-creado dentro del casco');
      return;
    }
    if (this.ctx && this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => {});
      this.tryFreshRunning('kick (resume sin efecto)');
    }
  }

  /** Conmutador de música (menú Opciones y botón 🔊 de la portada). */
  setMusic(on) {
    this.musicOn = !!on;
    try { localStorage.setItem('pp_music', this.musicOn ? '1' : '0'); } catch { /* */ }
    if (!this.musicOn) this.stopMusic();
    else if (this.musicWanted) this.startMusic();
  }

  /* ---------- r95 · VOLÚMENES SEPARADOS MÚSICA / EFECTOS ----------
   * Dos canales persistentes (pp_musicvol / pp_fxvol, 0..1) que el menú
   * AJUSTES › SONIDOS gobierna con sendas barras −/+. Aplicación EN VIVO:
   * la música del menú y la BSO del campeonato re-escalan su ganancia al
   * instante; el bus de efectos (fxBus) lo mismo. Cero toques a voz y
   * ambiente (canales propios con conmutador propio desde v2.x). */

  /** Volumen de la MÚSICA (menú + BSO de campeonatos). 0..1, persistente. */
  setMusicVol(v) {
    v = Math.min(1, Math.max(0, Number.isFinite(v) ? v : 1));
    this.musicVol = v;
    try { localStorage.setItem('pp_musicvol', String(v)); } catch { /* */ }
    try {
      if (this.ctx && this._musicGain && this.musicPlaying) {
        const t = this.ctx.currentTime;
        this._musicGain.gain.cancelScheduledValues(t);
        this._musicGain.gain.setValueAtTime(
          Math.max(0.0001, this._musicGain.gain.value || 0.0001), t);
        this._musicGain.gain.linearRampToValueAtTime(
          Math.max(0.0001, CONFIG_AUDIO.musica.base * v),
          t + CONFIG_AUDIO.musica.reajusteS);
      }
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
    try {
      // BSO del campeonato (canal del NÚCLEO): mismo criterio que
      // startArcadeMusic — mute/duck mandan, musicVol escala (SON6: y el
      // duck musical del rally multiplica mientras la bola esté viva).
      if (this.ctx && this._arcGain && this.arcPlaying) {
        const t = this.ctx.currentTime;
        const factorRally = this._arcRally
          ? Math.pow(10, (CONFIG_AUDIO.bso.rallyDuckDb || -3.5) / 20) : 1;
        const vol = Math.max(0.0001,
          (this.arcMute || this._arcDucked)
            ? 0.0001 : this.arcVol * v * factorRally);
        this._arcGain.gain.cancelScheduledValues(t);
        this._arcGain.gain.setValueAtTime(
          Math.max(0.0001, this._arcGain.gain.value || 0.0001), t);
        this._arcGain.gain.linearRampToValueAtTime(vol,
          t + CONFIG_AUDIO.bso.reajusteMs / 1000);   // r59: dato (150 ms)
      }
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
    try {
      // Música del salón (Hall / Arcade / Dojo / Cabaña / Observatorio / Rascacielos):
      // re-escala en vivo respetando hallMute, _hallSinMute y el duck musical del rally.
      if (this.ctx && this._hallGain && this.hallPlaying) {
        const t = this.ctx.currentTime;
        const factorRally = this._rallyQ
          ? Math.pow(10, ((CONFIG_AUDIO.bso && CONFIG_AUDIO.bso.rallyDuckDb) || -3.5) / 20) : 1;
        const vol = (this.hallMute && !this._hallSinMute)
          ? 0.0001 : Math.max(0.0001, CONFIG_AUDIO.salon.base * v * factorRally);
        this._hallGain.gain.cancelScheduledValues(t);
        this._hallGain.gain.setValueAtTime(
          Math.max(0.0001, this._hallGain.gain.value || 0.0001), t);
        this._hallGain.gain.linearRampToValueAtTime(vol,
          t + CONFIG_AUDIO.musica.reajusteS);
      }
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
  }

  /** Volumen de los EFECTOS (bus de SFX completo). 0..1, persistente. */
  setFxVol(v) {
    v = Math.min(1, Math.max(0, Number.isFinite(v) ? v : 1));
    this.fxVol = v;
    try { localStorage.setItem('pp_fxvol', String(v)); } catch { /* */ }
    try {
      if (this.ctx && this.fxBus) {
        const t = this.ctx.currentTime;
        this.fxBus.gain.cancelScheduledValues(t);
        this.fxBus.gain.setValueAtTime(
          Math.max(0.0001, this.fxBus.gain.value || 0.0001), t);
        this.fxBus.gain.linearRampToValueAtTime(Math.max(0.0001, v),
          t + CONFIG_AUDIO.buses.reajusteFxS);
      }
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
  }

  /** El juego marca si la música debe sonar ahora (menú abierto en VR). */
  setMusicWanted(wanted) {
    const w = !!wanted;
    if (w === this.musicWanted) {
      if (w && !this.musicPlaying && this.musicOn) this.startMusic();
      if (!w && this.musicPlaying) this.stopMusic();
      return;
    }
    this.musicWanted = w;
    if (w) this._menuReq = false;   // r149 · F-A1: una petición fresca del menú sustituye a la recuerda del salón
    if (w) this.startMusic(); else this.stopMusic();
  }

  /** Descarga y decodifica la pista (UNA sola vez: el AudioBuffer sirve
   *  para CUALQUIER contexto — BufferSource remuestrea solo; v2.31 elimina
   *  la carrera _musicLoading que dejaba la música sin cargar si el contexto
   *  cambiaba mientras llegaba el fetch, p. ej. al entrar en VR). */
  _loadMusic() {
    if (this._musicBuf || this._musicLoading) return;
    const url = (typeof window !== 'undefined') ? window.__PP_MUSIC_URL : null;
    if (!url || typeof fetch !== 'function') return;
    const ctx = this.ctx;
    if (!ctx) return;
    this._musicLoading = true;
    fetch(url).then((r) => r.arrayBuffer()).then((ab) =>
      new Promise((res, rej) => {
        try { res(ctx.decodeAudioData(ab.slice(0))); } catch (e) { rej(e); }
      }),
    ).then((buf) => {
      this._musicBuf = buf;
      console.info('[Audio] música lista (' + (buf.duration || 0).toFixed(1) + ' s)');
      if (this.ctx && this.musicWanted && this.musicOn) this.startMusic();
    }).catch(() => { /* sin música: nunca rompe el juego */ })
      .finally(() => { this._musicLoading = false; });
  }

  /** Bucle de música con fundido de entrada (ganancia 0,26). */
  startMusic() {
    try {
      this.kick();
      if (!this.ctx || !this.master || !this.musicOn || !this.musicWanted ||
          this.musMutePartida) return;   // fase 227: mute en partida
      // r32 · INVARIANTE UNA MELODÍA (sentido SALÓN→menú): con la música
      // del salón activada NO NACE la del menú — «la música del hall
      // activada es prioritaria sobre las otras que puedan sonar». Si el
      // icono la silenció (hallMute), el menú recupera SU aire.
      if (this.hallWanted && !this.hallMute) return;
      if (this.musicPlaying) return;
      // v2.122 · INVARIANTE UNA MELODÍA (ANTES de la carga del buffer): la
      // música del menú JAMÁS comparte aire con la BSO del campeonato. Todos
      // los caminos actuales emparejan setMusicWanted(true) con
      // setArcDuck(true); si alguno futuro se olvida, el duck se arma AQUÍ
      // aunque la pista del menú siga cargando — el canal del núcleo baja al
      // momento y los módulos (oeste/magia) leen _arcDucked en su
      // _syncMusicGain cada frame.
      if (!this._arcDucked) this.setArcDuck(true);
      if (!this._musicBuf) { this._loadMusic(); return; }
      const src = this.ctx.createBufferSource();
      src.buffer = this._musicBuf;
      src.loop = true;
      const g = this.ctx.createGain();
      const t = this.ctx.currentTime;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(
        Math.max(0.0001, CONFIG_AUDIO.musica.base * this.musicVol),
        t + CONFIG_AUDIO.musica.entradaS);   // r95: canal música · r59: dato
      src.connect(g); g.connect(this.master);
      src.start(t);
      this._musicSrc = src;
      this._musicGain = g;
      this.musicPlaying = true;
    } catch { /* nunca rompe el juego */ }
  }

  /** Fundido de salida (0,7 s) y parada. */
  stopMusic() {
    const src = this._musicSrc;
    const g = this._musicGain;
    this._musicSrc = null;
    this._musicGain = null;
    this.musicPlaying = false;
    if (!src || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(
        Math.max(0.0001, g.gain.value || CONFIG_AUDIO.musica.base), t);
      g.gain.linearRampToValueAtTime(0.0001, t + CONFIG_AUDIO.musica.salidaS);
      window.setTimeout(() => { try { src.stop(); } catch { /* ya parada */ } },
        CONFIG_AUDIO.musica.salidaS * 1000 + 100);
    } catch { /* */ }
  }

  /* ---------- v2.36 · BANDA SONORA DEL CAMPEONATO ----------
   * Igual de robusta que la música del menú: UNA decodificación (el
   * AudioBuffer sirve para cualquier contexto), bucle con fundido de
   * entrada, y SOLO suena cuando el arcade marca arcWanted (empieza al
   * empezar la partida, se detiene al acabar / salir). El volumen es
   * propio, persistente y silenciable desde el menú CRAZY. */

  setArcWanted(wanted) {
    const w = !!wanted;
    if (w === this.arcWanted) {
      if (w && !this.arcPlaying && !this.arcMute) this.startArcadeMusic();
      if (!w && this.arcPlaying) this.stopArcadeMusic();
      return;
    }
    this.arcWanted = w;
    if (w && !this.arcMute) this.startArcadeMusic(); else this.stopArcadeMusic();
  }

  _loadArcMusic() {
    if (this._arcLoading) return;
    let url = null;
    try {
      url = (typeof window !== 'undefined' && window.__PP_ARCADE_DATA &&
        window.__PP_ARCADE_DATA.musicUrl) || null;
    } catch { /* */ }
    if (!url || typeof fetch !== 'function') return;
    // AUDIT3 · la BSO es POR CAMPEONATO (locura bso.ogg · halloween
    // melodia.mp3 · oeste/magia bso.mp3 · valle/orbital bso.wav) y el
    // buffer era ETERNO: el 2.º campeonato de la sesión heredaba la pista
    // del 1.º (o no tenía ninguna). Si el musicUrl publicado cambió, el
    // buffer viejo NO vale: fuera (el tema vivo muere con su rampa de
    // salida — la recarga llega bajo el telón/telón de carga) y fetch del
    // nuevo. Mismo tema → el buffer sigue sirviendo (cero descargas).
    if (this._arcBuf && this._arcUrl !== url) {
      this._arcBuf = null;
      if (this.arcPlaying) this.stopArcadeMusic();
    }
    if (this._arcBuf) return;
    const ctx = this.ctx;
    if (!ctx) return;
    this._arcLoading = true;
    fetch(url).then((r) => r.arrayBuffer()).then((ab) =>
      new Promise((res, rej) => {
        try { res(ctx.decodeAudioData(ab.slice(0))); } catch (e) { rej(e); }
      }),
    ).then((buf) => {
      this._arcBuf = buf;
      this._arcUrl = url;
      console.info('[Audio] BSO del campeonato lista (' +
        (buf.duration || 0).toFixed(1) + ' s)');
      if (this.ctx && this.arcWanted && !this.arcMute) this.startArcadeMusic();
    }).catch(() => { /* sin BSO: nunca rompe el juego */ })
      .finally(() => { this._arcLoading = false; });
  }

  startArcadeMusic() {
    try {
      this.kick();
      if (!this.ctx || !this.master || !this.arcWanted || this.arcMute ||
          this.musMutePartida) return;   // fase 227: mute en partida
      if (this.arcPlaying) return;
      // v2.124 · INVARIANTE UNA MELODÍA (sentido BSO→menú): si la BSO va a
      // sonar DE VERDAD, la música del menú se retira ella (v2.122 cubría
      // solo el sentido contrario: menú→duck de la BSO). Así NINGÚN camino
      // futuro que olvide emparejar setMusicWanted/setArcDuck puede poner
      // dos melodías a la vez, ni siquiera con las carreras de re-bind de
      // la Quest al salir/entrar de VR.
      if (!this._arcDucked && this.musicPlaying) this.setMusicWanted(false);
      if (!this._arcBuf) { this._loadArcMusic(); return; }
      const src = this.ctx.createBufferSource();
      src.buffer = this._arcBuf;
      src.loop = true;
      const g = this.ctx.createGain();
      const t = this.ctx.currentTime;
      const vol = Math.max(0.0001,
        (this.arcMute || this._arcDucked) ? 0.0001 : this.arcVol * this.musicVol);   // r95: canal música
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol,
        t + CONFIG_AUDIO.bso.entradaS);
      src.connect(g); g.connect(this.master);
      src.start(t);
      this._arcSrc = src;
      this._arcGain = g;
      this.arcPlaying = true;
      // v2.125 · INVARIANTE UNA MELODÍA (extendido a BSOs PRIVADAS): si un
      // módulo de campeonato con motor propio (oeste/magia) tuviera su BSO
      // viva, la retira EL MISMO — nunca dos melodías a la vez, ni siquiera
      // por carreras de re-bind o caminos futuros sin emparejar.
      try {
        const mod = window.__PP_GAME && window.__PP_GAME.champs &&
          window.__PP_GAME.champs.mod;
        if (mod && typeof mod.musicOff === 'function') mod.musicOff();
      } catch { /* sin módulo: nada que retirar */ }
    } catch { /* nunca rompe el juego */ }
  }

  stopArcadeMusic() {
    const src = this._arcSrc;
    const g = this._arcGain;
    this._arcSrc = null;
    this._arcGain = null;
    this.arcPlaying = false;
    if (!src || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value || this.arcVol), t);
      g.gain.linearRampToValueAtTime(0.0001, t + CONFIG_AUDIO.bso.salidaS);
      window.setTimeout(() => { try { src.stop(); } catch { /* ya parada */ } },
        CONFIG_AUDIO.bso.salidaS * 1000 + 100);
    } catch { /* */ }
  }

  /** Aplica EN VIVO la ganancia que toca a la BSO según mute/duck/vol.
   *  v2.37: unifica los rampas de setArcVol/setArcMute/setArcDuck.
   *  SON6 · fase 295 · DUCK MUSICAL DEL RALLY (SON6-5): con la bola viva
   *  la BSO baja rallyDuckDb (−3.5 dB — MUSICAL, no silencio: la lección
   *  AUDIT2/AUDIT3 mandaba silenciarla entera y el dueño lo leyó como
   *  avería) y al caer el punto vuelve a SU volumen exacto. Reutiliza las
   *  rampas del duck del menú (bso.duckMs 250 / restauraMs 500). Los
   *  mutes/ducks vigentes SIGUEN mandando: un duck de menú o un mute
   *  silencian de verdad por encima de este ajuste fino. */
  _applyArcGain(ms = CONFIG_AUDIO.bso.reajusteMs) {   // r59: dato
    if (!this.arcPlaying || !this._arcGain || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const factorRally = this._arcRally
        ? Math.pow(10, (CONFIG_AUDIO.bso.rallyDuckDb || -3.5) / 20) : 1;
      const to = (this.arcMute || this._arcDucked)
        ? 0.0001 : Math.max(0.0001,
          this.arcVol * this.musicVol * factorRally);   // r95: canal música · AUDIT3 + SON6
      this._arcGain.gain.cancelScheduledValues(t);
      this._arcGain.gain.setValueAtTime(
        Math.max(0.0001, this._arcGain.gain.value || 0.0001), t);
      this._arcGain.gain.linearRampToValueAtTime(to, t + ms / 1000);
    } catch { /* nunca rompe el juego */ }
  }

  /** v2.37: DUCK de la BSO — el MENÚ del campeonato la silencia al abrirse
   *  y al cerrarse vuelve EXACTAMENTE al volumen que ya tenía (sin tocar
   *  arcVol ni el silencio manual del usuario). */
  _syncChampMusicSDK() {
    try {
      if (typeof window !== 'undefined' && typeof window.__PP_SYNC_CHAMP_MUSIC === 'function') {
        window.__PP_SYNC_CHAMP_MUSIC();
      }
    } catch { /* */ }
  }

  setArcDuck(duck) {
    duck = !!duck;
    if (duck === !!this._arcDucked) return;
    this._arcDucked = duck;
    if (!duck && this.arcWanted && !this.arcMute && !this.arcPlaying) {
      // el menú abrió antes de que la BSO llegara a sonar: arranca ahora
      this.startArcadeMusic();   // nace silenciosa si sigue el duck
    }
    this._applyArcGain(duck ? CONFIG_AUDIO.bso.duckMs
                            : CONFIG_AUDIO.bso.restauraMs);
    this._syncChampMusicSDK();
  }

  /** SON6 · fase 295 · DUCK MUSICAL DEL RALLY (SON6-5): «bajar la música
   *  −3.5 dB automáticamente mientras la bola está viva en juego, y
   *  restaurarla al terminar el punto». Lo llama rallyQuiet (el flanco
   *  del estado del árbitro que ya vive en el animate de c12) — CERO
   *  nuevo wiring de estados: mismo gancho, misma rampa que el duck del
   *  menú. Musical: el tema NUNCA muere, sólo se aparta −3.5 dB para que
   *  el rally (bote ~11 dB sobre la música) respire como en una partida
   *  real. Restauración EXACTA al volumen del usuario (arcVol·musicVol). */
  setArcRallyDuck(on) {
    const v = !!on;
    if (v === !!this._arcRally) return;
    this._arcRally = v;
    if (!this.arcPlaying || !this._arcGain || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const factor = v ? Math.pow(10,
        (CONFIG_AUDIO.bso.rallyDuckDb || -3.5) / 20) : 1;
      const to = (this.arcMute || this._arcDucked) ? 0.0001
        : Math.max(0.0001, this.arcVol * this.musicVol * factor);
      this._arcGain.gain.cancelScheduledValues(t);
      this._arcGain.gain.setValueAtTime(
        Math.max(0.0001, this._arcGain.gain.value || 0.0001), t);
      this._arcGain.gain.linearRampToValueAtTime(to,
        t + (v ? CONFIG_AUDIO.bso.duckMs : CONFIG_AUDIO.bso.restauraMs) / 1000);
    } catch { /* nunca rompe el juego */ }
  }

  /** Volumen de la BSO (0..1) — persistente y aplicado EN VIVO. */
  setArcVol(v) {
    const x = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : this.arcVol;
    this.arcVol = Math.round(x * 100) / 100;
    try { localStorage.setItem('pp_arcade_vol', String(this.arcVol)); } catch { /* */ }
    if (this.arcVol === 0) { this.setArcMute(true); return; }
    if (this.arcMute) { this.setArcMute(false); }
    this._applyArcGain(150);   // v2.37: respeta el duck del menú
    this._syncChampMusicSDK();
  }

  /** Silencio de la BSO — persistente, sin tocar el volumen guardado. */
  setArcMute(mute) {
    this.arcMute = !!mute;
    try { localStorage.setItem('pp_arcade_mute', this.arcMute ? '1' : '0'); } catch { /* */ }
    if (this.arcMute) this.stopArcadeMusic();
    else if (this.arcWanted) {
      this.startArcadeMusic();      // v2.37: nace silenciosa si el menú la ducks
      this._applyArcGain(150);
    }
    this._syncChampMusicSDK();
  }

  /* ---------- r32 (v3.6.128) · MÚSICA AMBIENTAL DEL SALÓN ----------
   * La pista del salón ABIERTO (campo `musica` de HALL_VARIANTES, c02 —
   * arcade.mp3 del NEÓN, observatorio.mp3 del OBSERVATORIO, dojo.mp3 del
   * DOJO — pistas del dueño). Robustez de la casa (patrón menú/BSO):
   * UNA decodificación por URL (caché _hallBufs — el AudioBuffer sirve
   * para cualquier contexto), bucle con fundido de entrada y salida, y
   * SOLO suena cuando el salón marca hallWanted (enterHall→exitHall).
   * Volumen 0,30 escalado por el canal MÚSICA del menú (musicVol, r95).
   * PRIORIDAD (dueño, r32): con la pista del salón viva NO suena ninguna
   * otra melodía en la estancia — startHallMusic retira la del menú y el
   * guard de startMusic impide que renazca mientras hallWanted dure. La
   * BSO de campeonato no necesita guard: SOLO suena en partida y el salón
   * no coexiste con ninguna (enterHall vive en el menú/visita). El ICONO
   * de la pared frontal (c08/c12) gobierna hallMute (persistente
   * pp_hallmus): silenciado el salón, si el menú quería sonar VUELVE. */

  /** El juego marca la pista que debe sonar ahora (salón abierto). Con
   *  url=null (museo/CABAÑA o salida del salón) se apaga y nada nace.
   *  r160 · ignoraMute: la sala ARCANO pide SU melodía propia exenta del
   *  mute del salón (informe del dueño: «no se escucha la melodía propia
   *  de esta sala» — el icono de la pared la silenciaba sin avisar y con
   *  la variante anfitrion era el único lugar donde se notaba). El icono
   *  sigue gobernando las PISTAS DEL SALÓN; la estancia propia manda. */
  setHallWanted(wanted, url, ignoraMute) {
    const w = !!wanted && typeof url === 'string' && !!url;
    const cambioUrl = w && url !== this._hallUrl;
    this._hallUrl = w ? url : this._hallUrl;
    this.hallWanted = w;
    this._hallSinMute = !!ignoraMute && w;
    if (!w) { this._menuReq = false; this._hallSinMute = false; this.stopHallMusic(); return; }   // r149 · F-A1: fuera del salón la recuerda expira
    if (this.hallMute && !this._hallSinMute) { this.stopHallMusic(); return; }   // icono: apagada (r160: la sala exenta pasa)
    if (this.hallPlaying && !cambioUrl) return;            // ya suena la suya
    if (this.hallPlaying && cambioUrl) this.stopHallMusic();  // salón nuevo
    this.startHallMusic();
  }

  setVozMutePartida(on) {
    /* r232/SYNC1 · RETIRADO el mute transitorio de la voz (fase 231): la
     * placa ES el ajuste global (setVoice — ppxr_voz_v1) y el megáfono
     * obedece a audio.voice. El método queda como NO-OP defensivo para
     * que ningún camino antiguo rompa; jamás silencia ya nada. */
    void on;
  }

  setMusMutePartida(on) {
    /* v3.11.3-AVT4 · fase 227 · CONMUTADOR DE MÚSICA EN PARTIDA (dueño):
     * «pequeño conmutador de sonido para activar/desactivar la música
     * durante una partida… el ámbito de influencia sólo afecta a la
     * partida, una vez se sale de ella vuelve a su estado previo».
     * Silencia AHORA los tres canales que pueden sonar en partida (pista
     * del salón, música del menú y BSO del campeonato) y al soltarlo los
     * devuelve si su wanted sigue vivo — las guardias de los start* ya
     * bloquean cualquier renacimiento mientras el mute dure. SIN
     * persistencia: no toca musicOn ni hallMute; cada partida arranca
     * con él apagado (c12 lo libera al cerrar la cartela del fin). */
    const v = !!on;
    if (v === this.musMutePartida) return;
    this.musMutePartida = v;
    try {
      if (v) {
        this.stopHallMusic();
        this.stopMusic();
        this.stopArcadeMusic();
      } else {
        if (this.hallWanted) this.startHallMusic();
        if (this.musicWanted && this.musicOn) this.startMusic();
        if (this.arcWanted && !this.arcMute) this.startArcadeMusic();
      }
      this._syncChampMusicSDK();
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
  }

  /** r254 · FLUID2 · SILENCIO EN EL RALLY (petición del dueño): durante el
   *  intercambio el render va al límite y el audio NO esencial sale del
   *  camino. Transitorio y sin persistencia (espejo del bloque probado de
   *  setMusMutePartida — el invariante «una melodía» queda intacto):
   *  (1) el bus de AMBIENTE (murmullo, aplausos, ohh) baja a 0 con rampa
   *  de 0,3 s y vuelve a su dato al caer el punto;
   *  (2) la música de cancha/menú/salón se pausa vía wanteds — y la BSO
   *  del campeonato se APARTA MUSICAL −3.5 dB (SON6-5: setArcRallyDuck,
   *  no silencio — lección AUDIT2/3);
   *  (3) el parloteo del rival se calla salvo el aviso de poder (v2.35);
   *  (4) el megáfono encola la locución (tope 2) y la suelta al caer el
   *  punto — los `force` de red hablan siempre.
   *  LOS PINGS DE JUGABILIDAD NUNCA: pala, bote, canto, red, suelo, swish,
   *  tick, serve, point y fanfarria viven por fxBus — intactos. */
  rallyQuiet(on) {
    const v = !!on;
    if (v === this._rallyQ) return;
    this._rallyQ = v;
    try {
      if (this.ambBus && this.ctx) {
        const t = this.ctx.currentTime;
        const gg = this.ambBus.gain;
        gg.cancelScheduledValues(t);
        gg.setValueAtTime(Math.min(1, gg.value || 1), t);
        gg.linearRampToValueAtTime(v ? 0.0001 : CONFIG_AUDIO.buses.ambiente,
          t + 0.3);
      }
      // AUDIT1 · DUCHA EN VEZ DE MUERTE (informe del dueño: «se está
      // reiniciando continuamente la música del campeonato, cada poco»):
      // Web Audio NO sabe pausar un BufferSource — el stop+start anterior
      // destruía la fuente y al caer el punto el tema renacía EN CERO por
      // cada punto del partido. Ahora las melodías VIVAS se duchan
      // (ganancia → 0,0001 con rampa) y al soltar vuelven a SU volumen
      // EXACTO: la fuente jamás muere, la posición del tema se conserva.
      // Los mutes/ducks vigentes mandan en el volumen de vuelta (una
      // melodía duchada por el menú NO resucita bajo el rally).
      const ducha = (g, destino) => {
        if (!g || !this.ctx) return;
        try {
          const t = this.ctx.currentTime;
          g.gain.cancelScheduledValues(t);
          g.gain.setValueAtTime(Math.max(0.0001, g.gain.value || 0.0001), t);
          g.gain.linearRampToValueAtTime(Math.max(0.0001, destino), t + 0.3);
        } catch { /* canal dormido: nada */ }
      };
      const volHall = (this.hallMute && !this._hallSinMute)
        ? 0.0001 : CONFIG_AUDIO.salon.base * this.musicVol;
      const volMenu = (!this.musicOn)
        ? 0.0001 : CONFIG_AUDIO.musica.base * this.musicVol;
      // AUDIT3 · la BSO del campeonato queda FUERA de la ducha del rally:
      // informe del dueño sobre AUDIT2 — «el sonido no se inicia, se
      // congela y pasado un momento vuelve a sonar»: el silencio por punto
      // (r254/AUDIT2) se leía como avería. El tema en bucle tras un gain
      // no cuesta CPU alguna (el coste real del rally lo pagaba el
      // DECODE, que ya corre bajo el telón); los mutes/ducks vigentes
      // siguen mandando por sus propios caminos. El AMBIENTE sí se ducha
      // (murmullo/aplausos fuera del intercambio, r254 intacto).
      // SON6 · fase 295 · la BSO NO se silencia, pero SÍ se aparta MUSICAL
      // (−3.5 dB con las rampas del duck del menú — SON6-5): la música
      // acompaña al punto y deja respirar al rally, y al caer la bola
      // vuelve EXACTA. El dueño pidió: «bajar la música −3.5 dB
      // automáticamente mientras la bola está viva en juego».
      const factorRally = v
        ? Math.pow(10, ((CONFIG_AUDIO.bso && CONFIG_AUDIO.bso.rallyDuckDb) || -3.5) / 20) : 1;
      this.setArcRallyDuck(v);
      ducha(this._hallGain, (this.hallMute && !this._hallSinMute) ? 0.0001 : volHall * factorRally);
      ducha(this._musicGain, (!this.musicOn) ? 0.0001 : volMenu * factorRally);
      if (!v) {
        // melodías que DEBÍAN sonar y aún no nacieron (buffer en vuelo
        // durante el rally): los start* levantan ahora, igual que antes
        if (this.hallWanted && !this.hallPlaying) this.startHallMusic();
        if (this.musicWanted && this.musicOn && !this.musicPlaying) this.startMusic();
        if (this.arcWanted && !this.arcMute && !this.arcPlaying) this.startArcadeMusic();
        this._vaciarColaRally();
      }
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
  }
  /** r254 · suelta la cola de locuciones guardadas durante el rally; el
   *  throttle de 6 s de announce manda — nunca ametralla el punto muerto. */
  _vaciarColaRally() {
    const cola = this._colaRally;
    this._colaRally = null;
    if (!cola || !cola.length) return;
    for (const t of cola) {
      try { this.announce(t, false); } catch { /* */ }
    }
  }

  /** Descarga y decodifica la pista del salón (UNA vez por URL: la caché
   *  evita re-descargas al alternar salones — patrón _loadMusic v2.31).
   *  v3.6.142 · FASE 144 · LRU REAL con tope 3: cada AudioBuffer son PCM
   *  decodificado (~10× el MP3 — cabana.mp3 4,2 MB ≈ 40 MB en memoria);
   *  antes se retenían TODOS los salones visitados para siempre. */
  _loadHallMusic() {
    const url = this._hallUrl;
    if (!this._hallBufsLRU) this._hallBufsLRU = [];   // defensa por si un
    // camino antiguo llegó antes que el constructor (reciclaje de escena)
    if (!url || this._hallLoading === url) return;
    if (this._hallBufs[url]) {
      // caché-hit: refresca el LRU (acceso = uso — sin esto un salón
      // recurrente envejece y la expulsión podría tocar el que suena)
      const lru = this._hallBufsLRU;
      const i = lru.indexOf(url);
      if (i >= 0) { lru.splice(i, 1); lru.push(url); }
      return;
    }
    if (typeof fetch !== 'function') return;
    const ctx = this.ctx;
    if (!ctx) return;
    this._hallLoading = url;
    fetch(url).then((r) => r.arrayBuffer()).then((ab) =>
      new Promise((res, rej) => {
        try { res(ctx.decodeAudioData(ab.slice(0))); } catch (e) { rej(e); }
      }),
    ).then((buf) => {
      this._hallBufs[url] = buf;
      // v3.6.142 · inserción LRU + expulsión (tope 3): el recién llegado
      // es el ÚLTIMO usado y nunca se expulsa a sí mismo; el que suena es
      // siempre el más reciente (startHallMusic pasa por aquí), así que el
      // shift sólo toca buffers dormidos — la fuente viva guarda SU
      // referencia y sigue sonando aunque su URL saliera de la caché.
      const lru = this._hallBufsLRU;
      const ya = lru.indexOf(url);
      if (ya >= 0) lru.splice(ya, 1);
      lru.push(url);
      while (lru.length > 3) {
        const viejo = lru.shift();
        if (viejo && viejo !== url) delete this._hallBufs[viejo];
      }
      console.info('[Audio] música del salón lista (' +
        (buf.duration || 0).toFixed(1) + ' s · ' + url + ')');
      if (this.ctx && this.hallWanted &&
          !(this.hallMute && !this._hallSinMute) &&
          this._hallUrl === url) this.startHallMusic();
    }).catch(() => { /* sin pista: nunca rompe el juego */ })
      .finally(() => { if (this._hallLoading === url) this._hallLoading = null; });
  }

  /** Bucle de la pista del salón con fundido de entrada (ganancia 0,30
   *  × musicVol). PRIORIDAD: retira la música del menú si estuviera viva. */
  startHallMusic() {
    try {
      this.kick();
      if (!this.ctx || !this.master || !this.hallWanted ||
          (this.hallMute && !this._hallSinMute) ||
          this.musMutePartida) return;   // fase 227: mute en partida
      if (this.hallPlaying) return;
      // INVARIANTE UNA MELODÍA (sentido SALÓN→menú): la pista del salón
      // manda — la del menú se retira ELLA (mismo patrón BSO v2.124).
      // r149 · F-A1: la petición del menú se RECUERDA (no se destruye) —
      // el icono de mute de la pared la necesita para devolver el aire
      // (setHallMute); antes este consumo dejaba esa rama MUERTA.
      if (this.musicPlaying) { this._menuReq = this.musicWanted; this.setMusicWanted(false); }
      if (!this._hallBufs[this._hallUrl]) { this._loadHallMusic(); return; }
      const src = this.ctx.createBufferSource();
      src.buffer = this._hallBufs[this._hallUrl];
      src.loop = true;
      const g = this.ctx.createGain();
      const t = this.ctx.currentTime;
      const factorRally = this._rallyQ
        ? Math.pow(10, ((CONFIG_AUDIO.bso && CONFIG_AUDIO.bso.rallyDuckDb) || -3.5) / 20) : 1;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(
        Math.max(0.0001, CONFIG_AUDIO.salon.base * this.musicVol * factorRally),
        t + CONFIG_AUDIO.salon.entradaS);   // r95: canal música · r59: dato
      src.connect(g); g.connect(this.master);
      src.start(t);
      this._hallSrc = src;
      this._hallGain = g;
      this.hallPlaying = true;
    } catch { /* nunca rompe el juego */ }
  }

  /** Fundido de salida (1,0 s) y parada del salón. */
  stopHallMusic() {
    const src = this._hallSrc;
    const g = this._hallGain;
    this._hallSrc = null;
    this._hallGain = null;
    this.hallPlaying = false;
    if (!src || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(
        Math.max(0.0001, g.gain.value || CONFIG_AUDIO.salon.base), t);
      g.gain.linearRampToValueAtTime(0.0001, t + CONFIG_AUDIO.salon.salidaS);
      window.setTimeout(() => { try { src.stop(); } catch { /* ya parada */ } },
        CONFIG_AUDIO.salon.salidaS * 1000 + 100);
    } catch { /* */ }
  }

  /** ICONO DE LA PARED (c08/c12): silencio del salón — persistente, sin
   *  tocar musicVol. Al silenciar, el menú recupera su música si la quería
   *  (hallWanted sigue vivo: el salón sigue abierto). Al reactivar, la
   *  pista del salón vuelve y retira la del menú (prioridad del dueño). */
  setHallMute(mute) {
    this.hallMute = !!mute;
    try { localStorage.setItem('pp_hallmus', this.hallMute ? '1' : '0'); } catch { /* */ }
    if (this.hallMute) {
      this.stopHallMusic();
      // r149 · F-A1: el aire vuelve al menú si él lo había pedido — por la
      // petición viva (musicWanted) o por la RECUERDA del salón (_menuReq,
      // consumida por startHallMusic). setMusicWanted(true) RE-ARMA el flag
      // y nace su aire; startMusic() a secas no bastaría (exige musicWanted).
      if ((this.musicWanted || this._menuReq) && this.musicOn && !this.musicPlaying) {
        this._menuReq = false;
        this.setMusicWanted(true);
      }
    } else if (this.hallWanted) {
      this.startHallMusic();   // retira la del menú por el camino (prioridad)
    }
  }

  /** Observador de estado por contexto: reintenta y avisa al recover() global. */
  _hookState(ctx) {
    if (!ctx || ctx.__ppHooked) return;
    ctx.__ppHooked = true;
    ctx.addEventListener?.('statechange', () => {
      if (this.ctx !== ctx) return;
      console.info('[Audio] estado ->', ctx.state, this.xrActive ? '(VR)' : '(2D)');
      if (ctx.state === 'running') {
        this._wdFails = 0;
        if (this.xrActive) this.blipAlive();  // el jugador OYE que el audio volvió
      } else if (ctx.state === 'suspended' && this.xrActive) {
        void ctx.resume().catch(() => {});
        window.setTimeout(() => {
          if (this.ctx === ctx && ctx.state !== 'running' && this.xrActive) {
            this.tryFreshRunning('statechange (suspended en VR)');
          }
        }, 900);
      }
    });
  }

  _create() {
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      try {
        this.ctx = new Ctor({ latencyHint: 'interactive' });
      } catch {
        this.ctx = new Ctor();
      }
      this._resetPools();   // SON7 · nacimiento limpio (sin pools heredados)
      this._wire(this.ctx);
      this._hookState(this.ctx);
      this.rebuilds++;
      console.info('[Audio] contexto creado · estado:', this.ctx.state);
      return true;
    } catch (e) {
      console.warn('[Audio] no se pudo crear el contexto:', e?.message);
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      return false;
    }
  }

  /** Crea un contexto NUEVO y lo adopta SOLO si consigue arrancar 'running'.
   *  Si no lo consigue, lo descarta y CONSERVA el contexto anterior: el audio
   *  NUNCA queda peor que antes del intento.
   *  (v2.8 cerraba el contexto viejo ANTES de crear el nuevo; si el nuevo
   *  nacía suspendido dentro de la sesión XR de la Quest, el resultado era
   *  mudez total e irreversible. Con esta política eso es imposible.) */
  tryFreshRunning(reason) {
    const now = performance.now();
    if (now - this._lastRebuild < 900) return false;
    this._lastRebuild = now;
    const old = this.ctx;
    let fresh = null;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      try { fresh = new Ctor({ latencyHint: 'interactive' }); }
      catch { fresh = new Ctor(); }
    } catch (e) {
      console.warn('[Audio] contexto nuevo falló:', e?.message);
      return false;
    }
    this.rebuilds++;
    console.info('[Audio] contexto nuevo ·', fresh.state, '·', reason);
    this._hookState(fresh);
    let done = false;
    const adopt = () => {
      if (done) return;
      done = true;
      this.master = null;
      this.noiseBuffer = null;
      this._resetPools();   // SON7 · los pools del ctx viejo MUEREN con él
      if (old && old !== fresh) { try { old.close(); } catch { /* ya cerrado */ } }
      this.ctx = fresh;
      try { this._wire(fresh); } catch { /* playOsc/playNoise quedan inermes */ }
      this._wdFails = 0;
      // v2.31: el contexto antiguo se CERRÓ — su música y su murmullo
      // murieron con él. Rearrancarlos en el nuevo (si tocaba haberlos).
      this.musicPlaying = false;
      if (this._amb) { this._amb = null; }
      // r32 · la pista del salón también murió con el contexto viejo:
      // rearranca ELLA PRIMERO (su guard en startMusic deja al menú sin
      // nacer mientras el salón la tenga activada — prioridad del dueño).
      this.hallPlaying = false;
      if (this.hallWanted && !this.hallMute) this.startHallMusic();
      if (this.musicWanted && this.musicOn) this.startMusic();
      if (this.ambWanted && this.ambience) {
        window.setTimeout(() => this.startMurmur(), 250);
      }
      // v2.36: la BSO del campeonato también muere con el contexto viejo
      this.arcPlaying = false;
      if (this.arcWanted && !this.arcMute) this.startArcadeMusic();
      if (this.xrActive) this.vrBound = true;   // confirmado DENTRO del casco
      console.info('[Audio] contexto NUEVO ADOPTADO (running) ·', reason);
      if (this.xrActive) this.blipAlive();
    };
    const discard = () => {
      if (done) return;
      done = true;
      try { fresh.close(); } catch { /* */ }
      console.info('[Audio] contexto nuevo descartado · se conserva el anterior ·', reason);
    };
    const decide = () => {
      if (done || !fresh) return;
      if (fresh.state === 'running') { adopt(); return; }
      void fresh.resume().catch(() => {});
      // v2.31: 1200 ms (600 se quedaba corto en la Quest; el resume del
      // contexto recién creado puede tardar más en decidirse)
      window.setTimeout(() => {
        if (done || !fresh) return;
        if (fresh.state === 'running') adopt(); else discard();
      }, 1200);
    };
    decide();
    return true;
  }

  /** Blip doble de confirmación: suena cuando el audio (re)arranca dentro de
   *  la sesión VR, para que el jugador sepa que ya hay sonido otra vez. */
  blipAlive() {
    const now = performance.now();
    if (now - this._lastAlive < 4000) return;
    this._lastAlive = now;
    this.playOsc(880, 1320, 0.14, 'sine', 0.35, 0);
    window.setTimeout(() => this.playOsc(1320, 1760, 0.18, 'sine', 0.3, 0), 160);
  }

  /** v2.29 · PRUEBA DE SONIDO del menú (Opciones): arpegio ascendente bien
   *  audible. Si el jugador NO lo oye y vuelve a pulsar (< 5 s), se interpreta
   *  como "no oigo nada": re-vinculación de la salida (contexto nuevo dentro
   *  del gesto del gatillo) + blip de confirmación. Auto-reparación en la
   *  mano del propio jugador, sin depender de la consola. */
  testSound() {
    const now = performance.now();
    const silent = (now - (this._lastSndTest || 0)) < 5000;
    this._lastSndTest = now;
    if (silent) {
      // reparación: la pulsación del gatillo es un gesto válido -> un ctx
      // nuevo creado aquí nace 'running' (se adopta SOLO si arranca)
      this.rebind('prueba de sonido: el jugador no la oyó');
      window.setTimeout(() => {
        this.blipAlive();
        this.playOsc(660, 660, 0.14, 'sine', 0.4, 0);
        window.setTimeout(() => this.playOsc(990, 990, 0.18, 'sine', 0.4, 0), 150);
      }, 250);
      return true;   // true = se intentó reparar
    }
    this.playOsc(523, 523, 0.16, 'sine', 0.45, 0);
    window.setTimeout(() => this.playOsc(659, 659, 0.16, 'sine', 0.45, 0), 170);
    window.setTimeout(() => this.playOsc(784, 784, 0.24, 'sine', 0.45, 0), 340);
    window.setTimeout(() => this.playOsc(1047, 1047, 0.3, 'sine', 0.3, 0), 510);
    return false;
  }

  ensure() {
    if (this.ctx) {
      const st = this.ctx.state;
      if (st === 'running') return;
      // 'closed'/'failed': un resume() ya no sirve NUNCA -> recrear.
      // (Antes este caso quedaba en silencio para siempre: la causa raíz
      // del "no suena nada".)
      if (st === 'closed' || st === 'failed') {
        this.ctx = null;
        this.master = null;
        this.noiseBuffer = null;
        this._create();
        return;
      }
      void this.ctx.resume().catch(() => {});
      return;
    }
    this._create();
  }

  /** Reactiva el audio SIEMPRE antes de sonar. Si tras el resume() el
   *  contexto sigue sin arrancar y ya hubo gesto de usuario, se RECONSTRUYE
   *  dentro de ese gesto: un AudioContext nuevo creado durante el gatillo
   *  de la Quest nace 'running'. */
  kick() {
    this.hadGesture = true;
    this.ensure();
    if (this.ctx && this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => {});
      // Intento recreativo SIN destruir el actual: si el nuevo arranca, se
      // adopta; si no, se conserva el previo (nunca queda peor).
      this.tryFreshRunning('kick (resume sin efecto)');
    }
  }

  /** Preparación AL PULSAR ENTRAR EN VR (gesto garantizado): repara un
   *  contexto enfermo y deja uno 'running' antes de la sesión inmersiva.
   *  NO destruye un contexto sano (era contraproducente en la Quest). */
  prepareVR() {
    this.hadGesture = true;
    this.ensure();
    if (this.ctx && this.ctx.state !== 'running') {
      this.tryFreshRunning('preparación VR (contexto enfermo)');
    }
  }

  /** RE-VINCULACIÓN al entrar/salir de VR: crea un contexto nuevo dentro de
   *  la sesión (nace ligado a la salida activa del casco) y lo adopta SOLO si
   *  arranca 'running'; en caso contrario conserva el anterior. */
  rebind(reason) {
    this.hadGesture = true;
    this.tryFreshRunning(reason || 're-vinculación de salida');
  }

  /** ¿El reloj de audio avanza? (false = estado 'running' pero grafo muerto) */
  clockAlive() {
    return this._ctAdvanced !== false;
  }

  watchdog(dt) {
    this._wdAcc += dt;
    if (this._wdAcc < 0.7) return;
    this._wdAcc = 0;
    // SON20 · VIGÍA DEL RELOJ: performance.now() que retrocede (el visor
    // re-calibra el timer al entrar/salir de foco o de sesión) queda
    // RECORRIDO y libera el cooldown de pala de inmediato — defensa en
    // profundidad junto al fix de difC < 0 de paddle().
    try {
      const ahora = performance.now();
      if (this._vigiaReloj !== undefined && ahora < this._vigiaReloj - 2) {
        this._lastPaddleSfx = 0;
      }
      this._vigiaReloj = ahora;
    } catch (eVig) { /* el vigía jamás rompe el watchdog */ }
    if (!this.ctx) {
      if (this.hadGesture) this._create();
      return;
    }
    if (this.ctx.state === 'running') {
      this._wdFails = 0;
      // DETECCIÓN DE GRAFO MUERTO: el estado dice 'running' pero el reloj
      // de audio (currentTime) lleva congelado ~2,8 s (4 ticks). Algunos
      // navegadores/VR dejan el contexto en ese estado zombi al cambiar el
      // foco de la ventana o re-enrutar la salida. Recreación de rescate
      // (adoptar-solo-si-running: nunca queda peor que antes).
      const ct = this.ctx.currentTime;
      this._ctAdvanced = Number.isFinite(ct) && ct > this._lastCT + 1e-4;
      this._lastCT = ct;
      if (this._ctAdvanced) {
        this._ctStalls = 0;
      } else if (++this._ctStalls >= 4 && this.hadGesture) {
        this._ctStalls = 0;
        this.tryFreshRunning('watchdog (reloj de audio congelado)');
      }
      return;
    }
    this.ctx.resume().catch(() => {});
    this._wdFails++;
    if (this._wdFails >= 5 && this.hadGesture) {
      this.tryFreshRunning('watchdog (suspended persistente)');
    }
  }

  /** SON7 · fase 296 · RESCATE CRÍTICO — LA CAUSA RAÍZ DEL «SILENCIO EN
   *  LAS SIGUIENTES PARTIDAS» (informe del dueño tras SON6): los POOLS de
   *  nodos sobrevivían al swap de contexto del rebind («salida fresca» por
   *  partida — c12 _salidaFrescaAudio). Tras la 1.ª re-vinculación:
   *  · _panPool (8 StereoPannerNodes de FX6) seguía lleno de nodos del
   *    contexto CERRADO — panNode() los servía por round-robin y TODO el
   *    bus de efectos (botes, golpeos, canto, red, fanfarria) moría en
   *    silencio para siempre (los panners sólo se CONECTAN al crearse).
   *  · _vocesReal acumulaba voces muertas cuyo onended nunca disparaba.
   *  Este reset corre en TODO nacimiento/adopción de contexto (_create y
   *  tryFreshRunning.adopt): jamás vuelve a servirse un nodo de un ctx
   *  muerto. resetAudioState() es la vía pública que llama c12 en cada
   *  inicio de partida (orden del dueño). */
  _resetPools() {
    for (const v of (this._vocesReal || [])) {
      try { v.src.onended = null; v.src.stop(); } catch (eV) { /* ya muerta */ }
    }
    this._vocesReal = [];
    this._panPool = [];
    this._panIdx = 0;
    this._revIRCache = null;
    this._revActiveKey = '';
  }

  /** AAA-1 · genera respuesta al impulso estéreo decorrelacionada (LCG determinista, 0 KB en disco) */
  _genRoomIR(ctx, cfg) {
    const sr = ctx.sampleRate || 44100;
    const len = Math.max(1, Math.floor(sr * cfg.dur));
    const buf = ctx.createBuffer(2, len, sr);
    const L = buf.getChannelData(0);
    const R = buf.getChannelData(1);
    let seed = 0x2F6E2B1;
    const nextRand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return (seed / 4294967296) * 2 - 1;
    };
    // Reflexiones tempranas discretas (8..35 ms) para ancho espacial realista
    const taps = [0.008, 0.013, 0.019, 0.024, 0.029, 0.035];
    for (let i = 0; i < taps.length; i++) {
      const idx = Math.floor(taps[i] * sr);
      if (idx >= len) break;
      const amp = 0.55 * Math.pow(0.76, i);
      if (i % 2 === 0) {
        L[idx] += amp;
        if (idx + 7 < len) R[idx + 7] += amp * 0.72;
      } else {
        R[idx] += amp;
        if (idx + 5 < len) L[idx + 5] += amp * 0.72;
      }
    }
    // Cola difusa exponencial suave
    for (let i = 0; i < len; i++) {
      const env = Math.exp(-cfg.decay * (i / len));
      L[i] += nextRand() * env * 0.35;
      R[i] += nextRand() * env * 0.35;
    }
    return buf;
  }

  /** AAA-1 · aplica la acústica de la sala activa al bus paralelo ConvolverNode */
  _applyArenaAcoustics() {
    if (!this.ctx || !this._revConvolver || !this._revGain || !this._revFilter) return;
    const rawKey = (typeof this._arenaKey === 'string' && this._arenaKey.trim())
      ? this._arenaKey.trim().toLowerCase() : 'pabellon';
    const key = Object.prototype.hasOwnProperty.call(ARENA_ACOUSTICS, rawKey) ? rawKey : 'pabellon';
    const opts = this._arenaOpts || {};
    const cfg = ARENA_ACOUSTICS[key];
    const bypass = !!(opts.passthrough || opts.perfMax || cfg.wet <= 0 || cfg.dur <= 0);
    const targetWet = bypass ? 0.0001 : cfg.wet;
    try {
      this._revFilter.frequency.value = cfg.lp;
      if (!bypass && this._revActiveKey !== key) {
        if (!this._revIRCache || this._revIRCacheCtx !== this.ctx) {
          this._revIRCache = new Map();
          this._revIRCacheCtx = this.ctx;
        }
        const cache = this._revIRCache;
        let ir = cache.get(key);
        if (ir) {
          cache.delete(key);
          cache.set(key, ir);
        } else {
          ir = this._genRoomIR(this.ctx, cfg);
          cache.set(key, ir);
          while (cache.size > 4) {
            const oldest = cache.keys().next().value;
            if (oldest === key) break;
            cache.delete(oldest);
          }
        }
        this._revConvolver.buffer = ir;
        this._revActiveKey = key;
      }
      const t = this.ctx.currentTime;
      const g = this._revGain.gain;
      if (typeof g.cancelScheduledValues === 'function') g.cancelScheduledValues(t);
      if (typeof g.setValueAtTime === 'function') g.setValueAtTime(Math.max(0.0001, g.value || 0.0001), t);
      if (typeof g.linearRampToValueAtTime === 'function') g.linearRampToValueAtTime(targetWet, t + 0.12);
      else g.value = targetWet;
    } catch (eAc) { /* el audio jamás rompe el juego */ }
  }

  /** AAA-1 · API pública de acústica espacial por sala/hall/campeonato */
  setArenaAcoustics(arenaKey, opts = {}) {
    this._arenaKey = arenaKey;
    this._arenaOpts = opts || {};
    this._applyArenaAcoustics();
  }

  /** SON7 · vía pública (orden del dueño: «resetAudioState() en cada inicio
   *  de partida») — el pool vuelve a 0 y ningún nodo viejo sobrevive. */
  resetAudioState() {
    this._resetPools();
  }

  panNode(pan) {
    if (!this.ctx || !this.master) return null;
    // FX6 · POOL de panners (8, round-robin): cada sonido creaba un
    // StereoPannerNode nuevo — una ráfaga de bote disparaba 10-15 nodos
    // simultáneos y el churn del recolector en pleno rally
    if (!this._panPool) this._panPool = [];
    const pool = this._panPool;
    let p;
    if (pool.length < 8) {
      p = this.ctx.createStereoPanner();
      p.connect(this.fxBus || this.master);
      pool.push(p);
    } else {
      p = pool[(this._panIdx = ((this._panIdx || 0) + 1) % 8)];
    }
    // NaN/Infinity -> 0 (un valor no finito aquí LANZA y mata el frame)
    p.pan.value = Number.isFinite(pan) ? Math.max(-1, Math.min(1, pan)) : 0;
    return p;
  }

  playOsc(freq, endFreq, dur, type, gain, pan) {
    try {
      this.kick();
      if (!this.ctx || !this.master) return;
      if (![freq, endFreq, dur, gain].every(Number.isFinite)) return;
      const dest = this.panNode(pan);
      if (!dest) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
      g.gain.setValueAtTime(Math.max(0.001, gain), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g); g.connect(dest);
      osc.start(t); osc.stop(t + dur + 0.02);
      // FX6 · desconexión al morir la voz (antes el osc/g quedaban
      // enganchados al bus hasta el GC)
      osc.onended = () => {
        try { g.disconnect(); osc.disconnect(); } catch { /* */ }
      };
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
  }

  playNoise(dur, filterFreq, q, gain, pan, type = 'bandpass') {
    try {
      this.kick();
      if (!this.ctx || !this.noiseBuffer) return;
      if (![dur, filterFreq, q, gain].every(Number.isFinite)) return;
      const dest = this.panNode(pan);
      if (!dest) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = filterFreq;
      filter.Q.value = q;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.001, gain), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter); filter.connect(g); g.connect(dest);
      src.start(t); src.stop(t + dur + 0.02);
      // FX6 · desconexión al morir la voz
      src.onended = () => {
        try { filter.disconnect(); g.disconnect(); src.disconnect(); }
        catch { /* */ }
      };
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
  }
  /* ---------- r62 · SFX REALES (síntesis modal incrustada) ----------
   * La bola suena a BOLA DE VERDAD: muestras físicas (modos de la cáscara
   * hueca de 40 mm + transitorio de contacto + cuerpo de la superficie)
   * decodificadas una sola vez y tocadas con playbackRate mapeado a la
   * VELOCIDAD del impacto (contacto más rígido = tono más alto — física
   * real) + jitter ±1,5% anti-ametralladora. Si la muestra aún no está
   * decodificada o falla, el camino SINTÉTICO de siempre responde intacto:
   * el audio NUNCA rompe el bucle del juego. */

  /** SON2b · Decodifica las 12 muestras (asíncrono, sin bloquear) EN EL
   *  CONTEXTO ACTIVO: 3 PRESETS de bote (real/son1/clasico — Ajustes ›
   *  Sonido › Sonido del bote) + variantes de pala por fuerza + canto/red/
   *  suelo. Se re-decodifica si cambia el contexto (_sfxBufsCtx) y lo que
   *  falle decode cae a su síntesis. El bote REAL del vídeo del dueño es
   *  el preset por defecto. */
  _loadSfxReales(ctx) {
    if (this._sfxLoading) return;
    if (typeof PP_SFX_REALES_B64 === 'undefined') return;
    // SON2b · si los buffers vigentes nacieron en OTRO contexto (swap VR,
    // rescate del watchdog, re-vinculación…), se descartan y se vuelven a
    // decodificar EN EL NUEVO: la Quest muda la salida de audio al entrar
    // en inmersivo y un AudioBuffer del contexto anterior puede quedar
    // MUDO aunque el contexto nuevo suene. Mientras re-decodifica (ms),
    // los golpes responden por la síntesis — el bote NUNCA calla.
    if (this._sfxBufs && this._sfxBufsCtx === ctx) return;
    this._sfxBufs = null;
    this._sfxBufsCtx = null;
    const _b64a = (s) => {
      const bin = atob(s);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return u8.buffer;
    };
    this._sfxLoading = true;
    const nombres = ['m4a_mesa_a', 'm4a_mesa_b', 'm4a_mesa_c',
      'cemento_mesa_a', 'cemento_mesa_b', 'cemento_mesa_c',
      'torneo_mesa_a', 'torneo_mesa_b', 'torneo_mesa_c',
      'real_mesa_a', 'real_mesa_b', 'real_mesa_c',
      'son1_mesa_a', 'son1_mesa_b', 'son1_mesa_c', 'clasico_mesa',
      'canto', 'red', 'suelo'];
    Promise.all(nombres.map((k) => new Promise((res) => {
      try {
        ctx.decodeAudioData(_b64a(PP_SFX_REALES_B64[k])).then(res, () => res(null));
      } catch (e) { res(null); }
    }))).then((bufs) => {
      this._sfxLoading = false;
      // SON3 · CARRERA: si el contexto cambió mientras decodificaba (swap
      // VR, rescate del watchdog…), los buffers nacerían del ctx VIEJO —
      // se re-decodifica contra el VIVO en vez de guardar buffers mudos.
      if (this.ctx && this.ctx !== ctx) {
        this._loadSfxReales(this.ctx);
        return;
      }
      const ok = {};
      const faltan = [];
      nombres.forEach((k, i) => { if (bufs[i]) ok[k] = bufs[i]; else faltan.push(k); });
      if (faltan.length) {
        console.warn('[Audio] SFX reales: decode falló en', faltan.join(', '),
          '— esas muestras caen a su síntesis');
      }
      // umbral: el BOTE es el protagonista (la pala ES el bote con goma —
      // SON13) + AL MENOS UN preset de bote presente; lo que falte cae a su
      // síntesis
      if (ok.m4a_mesa_a && (ok.m4a_mesa_a || ok.cemento_mesa_a ||
          ok.torneo_mesa_a || ok.real_mesa_a ||
          ok.son1_mesa_a || ok.clasico_mesa)) {
        // SON11 · fase 300 · «CRISTAL» se GENERA en runtime (0 KB en el
        // HTML): bola de vidrio sobre superficie dura — click + 3 modos
        // agudos largos. Se añade al banco junto a las decodificadas.
        try {
          const crist = this._genCristal(ctx);
          if (crist) ok.cristal_mesa_a = crist[0];
          if (crist) ok.cristal_mesa_b = crist[1];
          if (crist) ok.cristal_mesa_c = crist[2];
        } catch (eCri) { /* sin cristal cae a síntesis */ }
        this._sfxBufs = ok;
        this._sfxBufsCtx = ctx;   // SON2b · los buffers ya son DE este ctx
        // SON7 · overlay de muestras en ARCHIVOS (si existen, mandan)
        this._cargaMuestrasArchivo(ctx);
        console.info('[Audio] SFX reales listos (' + Object.keys(ok).length +
          '/19 muestras · bote: ' + this._presetBote() + ')');
      } else {
        // SON2b · sin umbral: mejor síntesis audible que buffers a medias
        this._sfxBufs = null;
      }
    }).catch(() => { this._sfxLoading = false; this._sfxBufs = null; });
  }

  /** SON11 · fase 300 · «CRISTAL (bola de vidrio)» — síntesis RUNTIME
   *  (0 KB en el HTML): golpe de una bola de vidrio sobre superficie dura —
   *  click inicial + 3 modos agudos con decay exponencial largo (la cola
   *  «cristalina» es lo que la hace CLARAMENTE distinta de las 5). El dueño
   *  pidió «un par de variantes muy distintas» (la otra es Cemento). */
  _genCristal(ctx) {
    if (!ctx || !ctx.createBuffer) return null;
    const SR = ctx.sampleRate;
    const variantes = [
      // [duración, modos [frecuencia Hz, tau s, amplitud]]
      [0.35, [[2400, 0.20, 1.0], [3800, 0.13, 0.6], [6100, 0.07, 0.35]]],
      [0.45, [[2280, 0.30, 1.0], [3960, 0.18, 0.7], [6450, 0.10, 0.4]]],
      [0.60, [[2140, 0.42, 1.0], [4230, 0.24, 0.8], [6850, 0.14, 0.5]]],
    ];
    const bufs = variantes.map(([dur, modos], vi) => {
      const n = Math.max(1, Math.round(dur * SR));
      const y = new Float32Array(n);
      // click inicial: dos muestras de impulso suavizado (el «toc»)
      y[0] = 0.9; y[1] = 0.45; y[2] = 0.18;
      for (const [f, tau, amp] of modos) {
        const w = 2 * Math.PI * f / SR;
        const deca = Math.exp(-1 / (tau * SR));
        let fase = 0;
        for (let i = 0; i < n; i++) {
          fase += w;
          y[i] += amp * Math.sin(fase) * Math.pow(deca, i);
        }
        // shimmer: micro-detune de la cola (el brillo del vidrio)
        const w2 = w * 1.006;
        let fase2 = 0;
        for (let i = 0; i < n; i++) {
          fase2 += w2;
          y[i] += amp * 0.22 * Math.sin(fase2) *
            Math.pow(Math.exp(-1 / (tau * 1.7 * SR)), i);
        }
      }
      const pico = Math.max(1e-6, Math.max(...y.map(Math.abs)));
      const buf = ctx.createBuffer(1, n, SR);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < n; i++) {
        ch[i] = y[i] / pico * 0.9 *
          (i > n - Math.round(0.02 * SR)
            ? (n - i) / Math.round(0.02 * SR) : 1);   // fade anti-clic
      }
      return buf;
    });
    return bufs;
  }

  /** SON2 · preset del BOTE activo (Ajustes › Sonido › Sonido del bote).
   *  Se lee de localStorage EN CADA bote — el cambio desde Ajustes suena
   *  EN VIVO sin reiniciar. SON7 · fase 296 · preset principal REAL.
   *  SON10 · fase 299 · DEFAULT = «M4A» — la variante CALCADA a la
   *  grabación del dueño (m4a_mesa_a/b/c extraídas fielmente del archivo:
   *  rebote interno + cola completa, tono fijo). El dueño: «yo quiero una
   *  variante que sea como el audio del archivo adjunto». Los otros cuatro
   *  siguen seleccionables. */
  _presetBote() {
    try {
      const v = localStorage.getItem('pp_sfxbote_v1');
      return (v === 'torneo' || v === 'son1' || v === 'real' ||
              v === 'clasico' || v === 'm4a' || v === 'cemento' ||
              v === 'cristal') ? v : 'm4a';
    } catch (e) { return 'm4a'; }
  }

  /** SON7 · fase 296 · CURVA DE PEGADA (orden del dueño: «curva de volumen
   *  con pegada para que golpes suaves también se oigan claros»).
   *  SON9 · fase 298 · CALIBRACIÓN LITERAL DEL DUEÑO (misión de las
   *  muestras reales del m4a): «0.48 + 0.52 * Math.pow(s, 0.6)» — suelo
   *  algo más alto y pendiente algo más suave que la SON7 (0.45+0.55):
   *  los suaves ganan presencia con las muestras reales limpias. */
  _curvaPegada(normV) {
    const v = Math.max(0, Math.min(1, Number.isFinite(normV) ? normV : 0));
    return 0.48 + 0.52 * Math.pow(v, 0.6);
  }

  /** SON7 · fase 296 · CARGADOR DE MUESTRAS REALES EN ARCHIVOS (orden del
   *  dueño: «prepara un cargador limpio para que podamos sustituir
   *  fácilmente los archivos de muestras reales sin tocar la lógica del
   *  motor»). Si existen assets/audio/samples/*.wav SUSTITUYEN a las
   *  embebidas b64 (mismo mapa de claves del despacho): mesa_suave →
   *  real_mesa_a · mesa_media → real_mesa_b · mesa_fuerte → real_mesa_c ·
   *  pala_suave → pala_a · pala_media → pala_b · pala_fuerte → pala_c ·
   *  red.wav → red · canto.wav → canto. Cada archivo se descarga UNA vez
   *  (caché raw por URL, sirve para cualquier ctx) y se re-decodifica en
   *  el contexto VIVO con TRIM de inicio a 0 ms (ataque instantáneo —
   *  _recortaSilencio). Ausencia/fallo 404 → siguen las embebidas: el bote
   *  NUNCA calla. Cambiar un .wav en esa carpeta cambia el sonido sin
   *  tocar ni una línea del motor.
   *  SON7b · BANDERA DE ACTIVACIÓN (lección del smoke de deploy_pages):
   *  sondear los 8 archivos con la fábrica vacía eran 8×404 en cada carga
   *  (ruido en red y en el smoke del deploy — 0 fallos de red es la norma).
   *  El cargador SOLO busca los WAV cuando pp_muestras_archivo = '1' en
   *  localStorage (o window.__PP_MUESTRAS_ARCHIVO = true): el dueño suelta
   *  sus archivos en assets/audio/samples/ y activa la bandera UNA vez —
   *  sin tocar el motor. Sin archivos y sin bandera: cero peticiones. */
  _cargaMuestrasArchivo(ctx) {
    try {
      let bandera = false;
      try {
        bandera = window.__PP_MUESTRAS_ARCHIVO === true ||
          localStorage.getItem('pp_muestras_archivo') === '1';
      } catch (eB) { /* */ }
      if (!bandera) return;   // fábrica: las embebidas mandan, cero 404
      const MAPA = {
        'mesa_suave.wav': 'real_mesa_a', 'mesa_media.wav': 'real_mesa_b',
        'mesa_fuerte.wav': 'real_mesa_c', 'pala_suave.wav': 'pala_a',
        'pala_media.wav': 'pala_b', 'pala_fuerte.wav': 'pala_c',
        'red.wav': 'red', 'canto.wav': 'canto',
      };
      const base = 'assets/audio/samples/';
      this._muestrasAB = this._muestrasAB || {};
      const aplica = () => {
        if (this.ctx !== ctx || !this._sfxBufs) return;   // carrera: ctx cambió
        for (const [f, clave] of Object.entries(MAPA)) {
          const ab = this._muestrasAB[f];
          if (!ab) continue;
          try {
            ctx.decodeAudioData(ab.slice(0)).then((buf) => {
              const t = this._recortaSilencio(buf);
              if (t && this._sfxBufs) this._sfxBufs[clave] = t;
            }, () => { /* wav roto: sigue la embebida */ });
          } catch { /* */ }
        }
      };
      const faltan = Object.keys(MAPA).filter((f) => !(f in this._muestrasAB));
      if (faltan.length) {
        Promise.all(faltan.map((f) =>
          fetch(base + f).then((r) => r.ok ? r.arrayBuffer() : null)
            .catch(() => null))).then((abs) => {
          faltan.forEach((f, i) => { this._muestrasAB[f] = abs[i]; });
          aplica();
        });
      } else {
        aplica();
      }
    } catch { /* el audio NUNCA rompe el juego */ }
  }

  /** SON7 · TRIM DE INICIO A 0 ms: corta el silencio de cabecera del wav
   *  (deja 2 ms de pre-roll para no clipppear el ataque) — el golpe suena
   *  DESDE EL PRIMER ms, sin colchón muerto. Buffer limpio → null si no
   *  aporta nada. */
  _recortaSilencio(buf) {
    try {
      const ch = buf.getChannelData(0);
      let pico = 0;
      for (let i = 0; i < ch.length; i += 8) pico = Math.max(pico, Math.abs(ch[i]));
      if (pico < 1e-4) return null;
      const umbral = Math.max(0.008, pico * 0.04);
      let i0 = 0;
      while (i0 < ch.length && Math.abs(ch[i0]) < umbral) i0++;
      if (i0 === 0) return buf;   // sin silencio de cabecera
      const pre = Math.min(i0, Math.floor(buf.sampleRate * 0.002));
      const nuevo = this.ctx.createBuffer(buf.numberOfChannels,
        ch.length - (i0 - pre), buf.sampleRate);
      for (let c = 0; c < buf.numberOfChannels; c++) {
        nuevo.getChannelData(c).set(buf.getChannelData(c).subarray(i0 - pre));
      }
      return nuevo;
    } catch { return null; }
  }

  /** SON5/SON6 · CALIBRACIÓN DE VOLUMEN DEL BOTE (petición del dueño: «igual
   *  se puede añadir... un ajuste de calibración de volumen»): slider
   *  0.3-2.5 de Ajustes › Sonido, persistente en pp_botevol. Se lee EN
   *  CADA bote — el cambio suena EN VIVO. SON6: se aplica a los CUATRO
   *  presets (torneo/real/son1/clasico — antes sólo a los calibrados) y
   *  el valor de FÁBRICA pasa de 1.0 a 1.4: la sonoridad percibida en el
   *  visor manda (el techo suave del master aguanta 2.5× sin clipping
   *  duro). Sólo afecta al BOTE DE MESA (pala/canto/red/suelo conservan
   *  su nivel: el dueño calibra el bote, no la mezcla entera). */
  _boteVol() {
    try {
      const v = parseFloat(localStorage.getItem('pp_botevol'));
      if (Number.isFinite(v)) return Math.min(2.5, Math.max(0.3, v));
    } catch (e) { /* */ }
    return 1.3;   // SON9 · fábrica 1.3 (calibración literal del dueño)
  }

  /** SON1/SON2 · elige la variante por FUERZA de impacto (0-1). Las
   *  muestras únicas (canto/red/suelo) se devuelven tal cual. Para la MESA
   *  aplica el preset activo (real_mesa*, son1_mesa* o clasico_mesa — la
   *  única sin variantes suena siempre igual): un bote suave usa _a, uno
   *  fuerte _c; a más fuerza, contacto más corto → más brillo y tono más
   *  alto. */
  _bufVariante(nombre, fuerza) {
    const B = this._sfxBufs;
    if (!B) return null;
    if (B[nombre]) return B[nombre];
    const f = Math.max(0, Math.min(1, Number.isFinite(fuerza) ? fuerza : 0.5));
    if (nombre === 'mesa') {
      // SON2 · orden con '' primero: un preset de muestra ÚNICA
      // (clasico_mesa) manda sobre los sufijos; con variantes, '' no
      // existe y cae a la de la fuerza
      const orden = f < 0.34 ? ['', '_a', '_b', '_c']
        : (f < 0.67 ? ['_b', '', '_a', '_c'] : ['_c', '_b', '_a', '']);
      const p = this._presetBote();
      for (const suf of orden) { if (B[p + '_mesa' + suf]) return B[p + '_mesa' + suf]; }
      // preset sin muestras decodificadas → cualquier bote disponible
      for (const k of ['m4a_mesa', 'cemento_mesa', 'cristal_mesa',
                       'torneo_mesa', 'real_mesa', 'son1_mesa',
                       'clasico_mesa']) {
        for (const suf of orden) { if (B[k + suf]) return B[k + suf]; }
      }
      return null;
    }
    const orden = f < 0.34 ? ['_a', '_b', '_c']
      : (f < 0.67 ? ['_b', '_a', '_c'] : ['_c', '_b', '_a']);
    for (const suf of orden) { if (B[nombre + suf]) return B[nombre + suf]; }
    return null;
  }

  /** Toca una muestra real con pan/ganancia/tono. true si SONÓ.
   *  v3.7.1-FEEL2 · offC (0 = punto dulce, 1 = canto) opcional: con offC > 0
   *  inserta un lowpass entre src y gn — centro abierto (~11 kHz) y canto
   *  sordo/hueco (~1,9 kHz, Q 1,8) — y desconecta TODOS sus nodos en
   *  onended (nada queda colgado hasta el GC del contexto). Con offC = 0 el
   *  camino es byte a byte el de siempre (sin nodo extra).
   *  SON1 · fuerza (0-1) opcional: elige variante mesa_a/b/c por fuerza.
   *  SON13/14 · fases 302/303 · 'pala' no tiene muestras propias: ES el
   *  bote de la gama activa con la amortiguación en runtime (low-pass suave
   *  2400 Hz + cola al 85 % — exactamente el bote, sin timbre distinto). */
  _playReal(nombre, pan, gain, rate, offC = 0, fuerza = 0.5, offInt = 1) {
    try {
      this.kick();
      // SON13/14 · fases 302/303 · LA PALA ES EL BOTE DE LA GAMA ACTIVA:
      // el dueño — «no uses otros sonidos diferentes... es exactamente el
      // bote pero amortiguado por el impacto sobre una superficie de la
      // madera de la pala». La pala toma EL BUFFER DEL BOTE ACTIVO
      // (_bufVariante('mesa', fuerza): misma selección por fuerza que el
      // bote — preset m4a/cemento/cristal/torneo/real/son1/clasico) y se
      // procesa EN RUNTIME con la amortiguación MÍNIMA de la madera (ver
      // más abajo: low-pass 2400 Hz + cola al 85 % — el timbre del bote
      // queda intacto). Sin muestras aparte: las claves pala_a/b salieron
      // del bloque.
      let gomaLP = null;
      let gomaHoja = null;
      let gomaCola = null;
      let buf = null;
      if (nombre === 'pala') {
        buf = this._bufVariante('mesa', fuerza);
        if (!buf) return false;   // sin bote no hay pala (misma familia)
      } else {
        buf = this._bufVariante(nombre, fuerza);
      }
      if (!buf || !this.ctx || !this.master) return false;
      // SON2b · guarda anti-buffer degenerado: un AudioBuffer sin canales o
      // con duración absurda suena a NADA sin avisar — se descarta y
      // responde la síntesis de siempre (el bote NUNCA calla).
      if (!(buf.duration > 0.004 && buf.duration < 2 &&
          buf.numberOfChannels > 0)) return false;
      if (![gain, rate].every(Number.isFinite)) return false;
      const dest = this.panNode(pan);
      if (!dest) return false;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      // SON10 · fase 299 · variante «Original (tu grabación)» (m4a del
      // dueño): TONO FIJO 1.0 — la muestra suena TAL CUAL a su archivo
      // (sin tono por velocidad ni jitter: el timbre jamás se deforma;
      // la fuerza la lleva el VOLUMEN con la curva de pegada).
      // SON11 · fase 300 · CEMENTO también: es derivada fiel de la misma
      // grabación (×0.62), misma regla de fidelidad.
      const rateFijo = (nombre === 'mesa' &&
        (this._presetBote() === 'm4a' || this._presetBote() === 'cemento'));
      src.buffer = buf;
      src.playbackRate.value = rateFijo ? 1
        : Math.max(CONFIG_AUDIO.sfx.tonoMinAbs,
        Math.min(CONFIG_AUDIO.sfx.tonoMaxAbs, rate));   // r59: dato
      const g = this.ctx.createGain();
      g.gain.value = Math.max(0.0001,
        Math.min(CONFIG_AUDIO.sfx.gananciaMaxAbs, gain));   // r59: dato
      // v3.7.1-FEEL2 · timbre por punto dulce: centro = abierto (11 kHz),
      // canto = sordo/hueco (11 kHz − 9,1 kHz·off² ⇒ ~1,9 kHz al borde) con
      // resonancia de «madera hueca» (Q 1,8) sólo en el canto
      let filt = null;
      if (offC > 0) {
        const off = Math.max(0, Math.min(1, offC));
        filt = this.ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 11000 - 9100 * (off * off) * Math.max(0, Math.min(1, offInt));
        filt.Q.value = off > 0.65 ? 1.8 : 0.7;
      }
      // SON15 · LA GOMA DE LA PALA en runtime (sólo 'pala'), fundada en la
      // acústica real del tenis de mesa (Russell 2018, Penn State; Wyerman
      // & Russell): el impacto bola-pala lo DOMINA el modo estructural de
      // la hoja ~1250 Hz — el cuerpo del bote del dueño (centroide 1345)
      // YA ES ese «tok» — la goma solo amortigua desde ~5920 Hz (mata el
      // brillo, no el cuerpo) y los modos de hoja viven en 980-1477 Hz.
      // Cadena: src → low-pass 2700 Hz (el brillo >3 kHz muere; el cuerpo
      // queda intacto) → peaking 1150 Hz +2 dB (presencia de hoja) → gain
      // con rampa que corta la cola al 80 % (la esponja absorbe un poco de
      // resonancia). EXACTAMENTE el bote de la gama activa, un poco más
      // goma (el dueño: «debe sonar algo más similar a goma»).
      if (nombre === 'pala') {
        gomaLP = this.ctx.createBiquadFilter();
        gomaLP.type = 'lowpass';
        gomaLP.frequency.value = 2700;
        gomaLP.Q.value = 0.7;
        gomaHoja = this.ctx.createBiquadFilter();
        gomaHoja.type = 'peaking';
        gomaHoja.frequency.value = 1150;
        gomaHoja.Q.value = 1.1;
        gomaHoja.gain.value = 2.0;
        gomaCola = this.ctx.createGain();
        gomaCola.gain.setValueAtTime(1, t);
        gomaCola.gain.linearRampToValueAtTime(0, t + buf.duration * 0.80);
      }
      if (gomaLP) {
        src.connect(gomaLP); gomaLP.connect(gomaHoja);
        gomaHoja.connect(gomaCola);
        // SON21 · fase 306 · EL PUNTO DULCE TENÍA LA CADENA CORTADA — CAUSA
        // RAÍZ DEL «SUENAN LOS GOLPES DEL SAQUE PERO NO LOS DEL INTERCAMBIO»
        // (video problemas_sonid02.mp4 del dueño con el panel SON20 visible:
        // evt 23 · vivo 23 · sonó 17 · dir 25 · cd15 6 · reloj! 0 · sfx0 0 ·
        // sinSal 0 · g35 0, y AUN ASÍ el oído no oía NINGÚN golpe del
        // intercambio). BISECCIÓN con WebAudio real (7 variantes de paddle()
        // en el juego de producción, MediaRecorder en el master): las voces
        // con offC = 0 SUENAN (pico capturado con la firma del peaking 1150)
        // y las voces con offC > 0 son MUDAS con muestra OK y src.start() en
        // un ctx running — exactamente la frontera saque (llamada directa
        // con offC 0: c12 49273, serveFromAI 50681, IA 48490) frente a
        // intercambio (evento físico con e.offC > 0, c12 54157). El corte
        // nació en SON13 (fase 302, v3.11.90): al fundar la pala sobre la
        // cadena de la goma (gomaLP → gomaHoja → gomaCola), el filtro del
        // punto dulce de FEEL2 quedó EN MEDIO — gomaCola.connect(filt || g)
        // lo alimentaba — pero la única rama que conecta filt → g es la del
        // else-if, que exige gomaLP null (pala dejó de tenerla). Resultado:
        // el tock del intercambio moría DENTRO del filtro, sin fugas, sin
        // errores, con panel verde («muestra OK» — el src arrancó). FIX:
        // la rama de la goma ENCADENA el filtro hasta la ganancia
        // (gomaCola → filt → g) y sin filtro cierra directo a g; el timbre
        // del punto dulce de FEEL2 (centro abierto ~11 kHz · canto sordo
        // ~1.9 kHz Q 1.8) vuelve a oírse sobre la goma de la pala.
        if (filt) { gomaCola.connect(filt); filt.connect(g); }
        else { gomaCola.connect(g); }
      } else if (filt) {
        src.connect(filt); filt.connect(g);
      } else {
        src.connect(g);
      }
      g.connect(dest);
      src.start(t);
      // SON6 · fase 295 · VOICE POOLING (máximo 8 voces de muestra REAL): en
      // la fase de micro-botes la física puede encolar más voces de las que
      // valen; si se supera el tope se detiene y LIBERA la voz más antigua
      // (su onended ya desconecta sus nodos — cero fugas, cero sobrecoste
      // de CPU). Rally normal jamás llega a 8 voces vivas (las muestras
      // duran ≤ 155 ms) — el pool sólo actúa de red de seguridad.
      if (!this._vocesReal) this._vocesReal = [];
      const voces = this._vocesReal;
      while (voces.length >= 8) {
        const vieja = voces.shift();
        try { vieja.src.stop(); } catch (eV) { /* ya muerta */ }
      }
      const voz = { src };
      voces.push(voz);
      // SON7 · fase 296 · TIMEOUT DE SEGURIDAD POR VOZ (orden del dueño:
      // «añade un timeout de seguridad por voz para que ninguna voz pueda
      // bloquear el pool jamás»): si el onended no llegara (contexto
      // cerrado por el rebind de una partida nueva, estado zombi del
      // navegador…), el temporizador libera la voz IGUALMENTE.
      voz.timer = window.setTimeout(() => {
        const i = voces.indexOf(voz);
        if (i >= 0) voces.splice(i, 1);
      }, Math.ceil((buf.duration || 0.2) * 1000) + 400);
      // limpieza total en onended (regla FEEL2: sin nodos colgados)
      src.onended = () => {
        try { clearTimeout(voz.timer); } catch (eT) { /* */ }
        const i = voces.indexOf(voz);
        if (i >= 0) voces.splice(i, 1);
        try { src.disconnect(); } catch (e) { /* */ }
        try { if (filt) filt.disconnect(); } catch (e) { /* */ }
        try { if (gomaLP) gomaLP.disconnect(); } catch (e) { /* */ }
        try { if (gomaHoja) gomaHoja.disconnect(); } catch (e) { /* */ }
        try { if (gomaCola) gomaCola.disconnect(); } catch (e) { /* */ }
        try { g.disconnect(); } catch (e) { /* */ }
      };
      return true;
    } catch { return false; }
  }

  /** r62 · tono por IMPACTO: strength 0→lo · 1→hi + jitter ±1,5% (dos
   *  botes idénticos JAMÁS suenan clavados — nada de ametralladora). */
  _sfxRate(strength, lo, hi) {
    const s = Math.max(0, Math.min(1, Number.isFinite(strength) ? strength : 0));
    const jit = CONFIG_AUDIO.sfx.jitterBase +
      Math.random() * CONFIG_AUDIO.sfx.jitterAmplitud;   // r59: dato
    return (lo + (hi - lo) * s) * jit;
  }

  paddle(pan, strength, offC = 0, speed = 0, pm = null) {
    // SON7 · fase 296 · COOLDOWN 15 ms de PALA (orden del dueño: «cooldown
    // mínimo de 15 ms por superficie, mesa vs pala INDEPENDIENTES»): sólo
    // contra dobles disparos del mismo frame de física. El gate de roces de
    // c12 (35 ms, REST2) sigue en su sitio; este cubre también las llamadas
    // directas (arcade, IA, dobles). NUNCA silencia un rally real.
    // SON20 · A PRUEBA DE RELOJES QUE SALTAN ATRÁS — LA CAUSA RAÍZ del
    // «solo suena el primer golpe» (captura del dueño con el panel SON19:
    // diagnóstico del motor dormido desde el 2.º golpe, «rival sonó 1»
    // clavado toda la partida, mudos a cero, destello ausente en MIS
    // golpeos y presentes en los botes). El ÚNICO retorno temprano de
    // paddle() antes del diagnóstico es este cooldown: con el reloj del
    // visor re-calibrado (performance.now() retrocede; conocido del
    // navegador Quest) la resta se vuelve NEGATIVA y -X < 15 era CIERTO:
    // TODA la pala (propia y rival) enmudecía para siempre sin tocar los
    // botes — que no pasan por paddle() — exactamente el partido grabado.
    // El dedupe sano exige dif ∈ [0, 15): una dif negativa (reloj saltado
    // atrás) resincroniza abajo y SUENA igualmente.
    const tP = performance.now();
    const difC = tP - (this._lastPaddleSfx || 0);
    if (difC >= 0 && difC < 15) {
      return;
    }
    this._lastPaddleSfx = tP;
    const P = CONFIG_AUDIO.sfx.pala;   // r59: la fila MANDA
    const s = Math.max(P.piso, Math.min(1, strength));
    // r62: muestra real «tock» de goma+hoja — el tono sube con la velocidad
    // v3.7.1-FEEL2 · PSICOACÚSTICA: el oído confirma lo mismo que siente la
    // mano — canto = golpe sordo (pitch −8 %), smash fuerte y centrado =
    // bottoming-out contra la madera (pitch +6..12 % y «crack» de 18 ms).
    const off = Math.max(0, Math.min(1, offC || 0));
    let rate = this._sfxRate(strength, P.tonoMin, P.tonoMax);
    if (off > 0.65) rate *= 0.92;
    if (speed > 6.5 && off < 0.65) {
      rate *= 1 + Math.min(0.12, (speed - 6.5) * 0.025);
    }
    // SON6 · fase 295 · MADERA TAMBIÉN EN GOLPES MEDIOS (petición: «refuerza
    // ligeramente el transitorio de madera para que el contraste entre
    // golpe suave y remate sea más inmediato»): el crack ya no exige un
    // smash (6.5 m/s) — entra SUAVE desde maderaUmbral (4.8 m/s) con la
    // misma rampa de ganancia (0 en el umbral → nivel completo a ~8.3),
    // así la esponja cálida de los golpes flojos contrasta sin saltos con
    // la madera seca de los medios y el remate. La jerarquía del bote
    // («el bote manda» ~3 dB) queda intacta: el crack es un ACCENTO corto
    // de 18 ms sobre el golpeo, no una subida de nivel del canal pala.
    if (speed > (P.maderaUmbral || 4.8) && off < 0.65) {
      this._woodCrack(pan, speed);
    }
    // FASE P3 · Diferenciación psicoacústica: sweet-spot smash resonante vs
    // toque plano de madera seco (separado del cepillado de spin _brushLayer)
    if (speed >= 5.8 && off < 0.35) {
      this._sweetSmashBody(pan, speed);
    } else if (speed >= 3.0 && speed < 5.8 && off < 0.45 && (!pm || !pm.spin || pm.spin < 16)) {
      this.playOsc(1680, 1020, 0.014, 'triangle', 0.045 * s, pan);
    }
    // SON7 · curva de PEGADA en la muestra real (0.45 + 0.55·s^0.6): un
    // golpe suave ya no se esconde — suelo 0.45 con respuesta rápida al
    // subir la velocidad (pow 0.6). El mapeo de tono por impacto queda
    // intacto (es física, no volumen).
    const ganP = P.nivel * this._curvaPegada(s);
    // AUD18 · MODULACIÓN FÍSICA del golpe (port SON18, sin muestras, sin
    // red): pm = payload vivo del consumidor (c12 _amMods, objeto
    // REUTILIZADO — cero asignaciones por impacto) con { on, spin,
    // vOut, perfMax, am }. pm null / enabled = 0 ⇒ camino LEGADO byte a
    // byte (kill-switch instantáneo sin rebuild). SON7 cooldown, SON20
    // reloj, SON6 madera y la curva de pegada SON7: sin cambios.
    const AM = (pm && pm.on === 1 && pm.am) ? pm.am : null;
    const offInt = AM ? Math.max(0, Math.min(1, AM.offCFilter)) : 1;
    const muestraOk = this._playReal('pala', pan, ganP, rate, offC, s, offInt);
    if (muestraOk) {
      if (AM) this._brushLayer(pan, pm, off, s);
      return;
    }
    if (!AM) {
      this.playNoise(0.05, 1400, 1.2, 0.55 * s, pan);
      this.playOsc(190 - 40 * s, 110, 0.09, 'triangle', 0.5 * s, pan);
      return;
    }
    // AUD18 · síntesis sin muestra: filtro/decay por punto dulce
    // (offCFilter: centro limpio — canto/mango seco y apagado) y tono
    // con jitter determinista anti-ametralladora.
    const jS = this._amJitter(AM);
    const dOff = off * offInt;
    this.playNoise(0.05 - 0.015 * dOff, 1400 * (1 - 0.30 * dOff) * jS, 1.2,
      0.55 * s, pan);
    this.playOsc((190 - 40 * s) * jS, 110, 0.09 - 0.02 * dOff, 'triangle',
      0.5 * s, pan);
    this._brushLayer(pan, pm, off, s);
  }

  /** v3.7.1-FEEL2 · transitorio de MADERA del bottoming-out (18 ms): en los
   *  smashes fuertes la bola comprime la esponja hasta la madera — «crack»
   *  seco (triangle 2400→950 Hz) que da al remate ganador su firma audible.
   *  Por el bus de efectos (panNode → sfx) y se desconecta solo en onended.
   *  SON6 · entra desde maderaUmbral (4.8 m/s, datos en c02) con ganancia
   *  proporcional: a 6.5 m/s suena a la mitad — el mismo crack de siempre
   *  en el smash, un antelación suave en los medios. */
  _woodCrack(pan, speed) {
    try {
      this.kick();
      if (!this.ctx || !this.master) return;
      const P = CONFIG_AUDIO.sfx.pala;
      const um = (P && P.maderaUmbral) || 4.8;
      const nv = (P && P.maderaNivel) || 0.12;
      const dest = this.panNode(pan);
      if (!dest) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2400, t);
      osc.frequency.exponentialRampToValueAtTime(950, t + 0.018);
      g.gain.setValueAtTime(Math.max(0.001,
        nv * Math.min(1, (speed - um) / 3.5)), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
      osc.connect(g); g.connect(dest);
      osc.onended = () => {
        try { osc.disconnect(); } catch (e) { /* */ }
        try { g.disconnect(); } catch (e) { /* */ }
      };
      osc.start(t); osc.stop(t + 0.022);
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
  }
  /** FASE P3 · Cuerpo grave resonante del sweet-spot smash (55 ms).
   *  Conecta a panNode(pan) y desconecta en onended (cero fugas). */
  _sweetSmashBody(pan, speed) {
    try {
      this.kick();
      if (!this.ctx || !this.master) return;
      const dest = this.panNode(pan);
      if (!dest) return;
      const k = Math.max(0.2, Math.min(1, (speed - 5.6) / 3.5));
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(76, t + 0.055);
      g.gain.setValueAtTime(Math.max(0.001, 0.18 * k), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      osc.connect(g); g.connect(dest);
      osc.onended = () => {
        try { osc.disconnect(); } catch (e) { /* */ }
        try { g.disconnect(); } catch (e) { /* */ }
      };
      osc.start(t); osc.stop(t + 0.060);
      const o2 = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(360, t);
      o2.frequency.exponentialRampToValueAtTime(190, t + 0.026);
      g2.gain.setValueAtTime(Math.max(0.001, 0.09 * k), t);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
      o2.connect(g2); g2.connect(dest);
      o2.onended = () => {
        try { o2.disconnect(); } catch (e) { /* */ }
        try { g2.disconnect(); } catch (e) { /* */ }
      };
      o2.start(t); o2.stop(t + 0.030);
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
  }
  /* AUD18 · MICRO-CAPA DE CEPILLADO (spin) del golpe de pala: ruido
   * band-pass 2.5–6 kHz de 15–35 ms cuando |spin| ≥ spinThresh,
   * proporcional al giro aplicado y atenuado por el punto dulce
   * (offCFilter: el canto roza más seco). REUTILIZA this.noiseBuffer
   * (cero asignaciones por disparo: sólo los nodos one-shot de siempre)
   * y se salta en Máxima Fluidez (impactos secos y directos). */
  _brushLayer(pan, pm, off, s) {
    try {
      const AM = pm.am;
      if (pm.perfMax) return;
      const spin = Number.isFinite(pm.spin) ? pm.spin : 0;
      const th = Number.isFinite(AM.spinThresh) ? Math.max(0, AM.spinThresh) : 20;
      if (spin < th) return;
      const w = Math.min(1, (spin - th) / 30);   // saturación a +30 rad/s
      const mix = Math.max(0, Math.min(1, AM.brushMix));
      const offF = Math.max(0, Math.min(1, AM.offCFilter));
      const g = 0.20 * mix * w * (1 - 0.35 * off * offF);
      if (g < 0.008) return;
      const jit = this._amJitter(AM);
      const f0 = (2500 + 3500 * w) * jit;        // 2.5–6 kHz ± jitter
      const dur = 0.035 - 0.020 * w;             // 35 → 15 ms (más giro = menos)
      this.playNoise(dur, f0, 3.5, g, pan, 'bandpass');
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
  }
  /* AUD18 · jitter DETERMINISTA y ACOTADO ±pitchJitter (LCG con semilla
   * fija por sesión — el mismo tren de disparos produce la misma
   * variación; nada de Math.random en el camino de impacto). */
  _amJitter(AM) {
    this._amSeed = ((this._amSeed || 0x9E3779B9) * 1664525 + 1013904223) >>> 0;
    const j = ((this._amSeed >>> 8) & 0xffff) / 65535;   // [0, 1]
    const p = Math.max(0, Math.min(0.12, (AM && AM.pitchJitter) || 0));
    return 1 - p + 2 * p * j;                            // [1−p, 1+p]
  }
  tableBounce(pan, strength, normX = 0, normZ = 0, rateMul = 1) {
    const P = CONFIG_AUDIO.sfx.mesa;   // r59: la fila MANDA
    const s = Math.max(P.piso, Math.min(1, strength));
    // BLOC1 · PARTE 3.1 · resonancia modal por posición (x, z): el CENTRO
    // suena algo más grave y pleno (rate bajo + cuerpo grave corto) y hacia
    // bordes/esquinas gana brillo y sequedad (rate alto + cola aguda y
    // corta). normX/normZ ∈ [0,1] (0 = centro, 1 = borde/esquina) llegan de
    // c12 con la posición real del bote; el paneo estéreo sigue siendo el
    // pan(x) del consumidor. Legado sin argumentos: centro (0, 0).
    const nx = Number.isFinite(normX) ? Math.min(1, Math.max(0, normX)) : 0;
    const nz = Number.isFinite(normZ) ? Math.min(1, Math.max(0, normZ)) : 0;
    const borde = Math.max(nx, nz);          // 0 centro · 1 borde/esquina
    const cuerpo = 0.86 + 0.24 * borde;      // centro 0.86 (grave) · borde 1.10 (brillo)
    // SON5 · fase 294 · TORNEO (default) y REAL se tratan como CALCO:
    // rate ≈ 1.0 (las variantes de cada preset YA codifican la física por
    // fuerza — el barrido de tono desafinaría; lección SON3) y volumen
    // casi constante (piso 0.6 — ningún bote se pierda). son1/clasico
    // conservan SU física de tono intacta. SON6 · rateMul (fase de
    // micro-botes de c12: «tok.. tok. t-t-t» — +2% por bote adicional).
    const p = this._presetBote();
    const esCalco = (p === 'real' || p === 'torneo');
    const rm = (Number.isFinite(rateMul) && rateMul > 0)
      ? Math.min(1.5, Math.max(0.5, rateMul)) : 1;
    const rate = esCalco
      ? (CONFIG_AUDIO.sfx.jitterBase +
        Math.random() * CONFIG_AUDIO.sfx.jitterAmplitud) * rm
      : this._sfxRate(strength, P.tonoMin, P.tonoMax) * cuerpo * rm;
    // SON4 · fase 293 · el bote MANDA: P.nivelReal (1.08) para los
    // presets calibrados (real/torneo) — casi 3 dB sobre la pala y ~11 dB
    // sobre la música; piso 0.65 para que ni el bote más suave se pierda.
    // SON5 · SLIDER DE CALIBRACIÓN del dueño (pp_botevol 0.3-2.5, leído
    // EN CADA bote — «igual se puede añadir... un ajuste de calibración»).
    // SON6 · fase 295 · CALIBRACIÓN UNIVERSAL: el multiplicador se aplica
    // a los CUATRO presets (torneo/real/son1/clasico) — se elimina la
    // restricción «sólo el calco» (los presets de modelo físico también
    // obedecen al slider) — y la FÁBRICA es 1.4 (_boteVol).
    // SON7 · fase 296 · CURVA DE PEGADA (0.45 + 0.55·s^0.6) en vez de la
    // lineal (0.6+0.4·s): el bote más suave entra con suelo 0.45·nivelReal
    // — NINGÚN bote se esconde, y los fuertes llegan casi al mismo techo
    // de siempre. nivelReal/nivel y boteVol (calibración del dueño) intactos.
    const gn = (esCalco ? P.nivelReal : P.nivel) * this._curvaPegada(s) *
      this._boteVol();
    if (this._playReal('mesa', pan, gn, rate, 0, s)) {
      if (borde < 0.35) {
        this.playOsc(210, 150, 0.05, 'sine', 0.10 * (1 - borde / 0.35) * s, pan);
      }
      return;
    }
    this.playOsc(950 * cuerpo, 700 * cuerpo, 0.05, 'sine', 0.4 * s, pan);
    this.playNoise(0.02, 3000 * (0.9 + 0.45 * borde), 2, 0.18 * s, pan);
    if (borde > 0.45) {
      this.playNoise(0.016, 4200, 2.4, 0.10 * (borde - 0.45) / 0.55 * s, pan);
    }
    if (borde < 0.35) {
      this.playOsc(210, 150, 0.05, 'sine', 0.10 * (1 - borde / 0.35) * s, pan);
    }
  }
  /** r62 · CANTO de la mesa: «ping» metálico con cola (muestra física
   *  propia — modos inarmónicos con beating). Sin muestra: el pock seco.
   *  BLOC1 · PARTE 3.1 · la posición (x, z) modula el rate igual que el
   *  bote llano (el canto de una esquina responde más brillante). */
  tableEdge(pan, strength, normX = 0, normZ = 0, pm = null) {
    const P = CONFIG_AUDIO.sfx.canto;   // r59: la fila MANDA
    const s = Math.max(P.piso, Math.min(1, strength));
    const nx = Number.isFinite(normX) ? Math.min(1, Math.max(0, normX)) : 0;
    const nz = Number.isFinite(normZ) ? Math.min(1, Math.max(0, normZ)) : 0;
    const cuerpo = 0.88 + 0.2 * Math.max(nx, nz);
    // AUD18 · edgeWood: el canto SE RECONOCE SIN MIRAR — más hueco y
    // agudo (rate × jitter determinista propio) y más SECO (tick de
    // ataque 18 ms band-pass alto). pm absent / enabled = 0 ⇒ jit = 1
    // y ew = 0: el camino es el legado byte a byte (×1 IEEE identidad).
    const AM = (pm && pm.on === 1 && pm.am) ? pm.am : null;
    const ew = (AM && !pm.perfMax) ? Math.max(0, Math.min(1, AM.edgeWood)) : 0;
    const jit = AM ? this._amJitter(AM) : 1;
    if (this._playReal('canto', pan, P.nivel * s,
        this._sfxRate(strength, P.tonoMin, P.tonoMax) * cuerpo * jit, 0, s)) {
      if (ew > 0) this.playNoise(0.018, 5200 * jit, 4, 0.14 * s * ew, pan, 'bandpass');
      return;
    }
    this.tableBounce(pan, s, normX, normZ);
    if (ew > 0) this.playNoise(0.014, 4800 * jit, 4, 0.10 * s * ew, pan, 'bandpass');
  }
  net(pan, strength, tang = 0, pm = null) {
    const P = CONFIG_AUDIO.sfx.red;   // r59: la fila MANDA
    const s = Math.max(P.piso, Math.min(1, Number.isFinite(strength) ? strength : 0.5));
    // BLOC1 · PARTE 3.2 · roce tangencial vs golpe seco: el ROCE (tang alta)
    // alarga la resonancia y la apaga (tela que se desliza, capa de ruido
    // bandpass suave); el SECO queda corto y vivo. tang ∈ [0,1] lo calcula
    // c12 con la medida de c05 (tangNet/(tangNet+impactZ), roce suave ≥ 0.65).
    const tz = Number.isFinite(tang) ? Math.min(1, Math.max(0, tang)) : 0;
    const roce = tz > 0.5;
    // AUD18 · netSplit: separación TÍMBRICA cinta vs malla —
    // · CINTA (roce superior/tangencial — cintaGrazeMu): chasquido CORTO
    //   y TENSO (8–18 ms, band-pass ~3.6 kHz ± jitter + click cuadrado).
    // · TELA (impacto en la malla): golpe SORDO amortiguado escalado por
    //   la ENERGÍA del impacto (s² ∝ v²) — cuerpo grave corto.
    // pm absent / enabled = 0 ⇒ AM null, jitR = 1 y split = 0: el cuerpo
    // de arriba y estas llamadas son el legado byte a byte. En Máxima
    // Fluidez las capas extra se saltan.
    const AM = (pm && pm.on === 1 && pm.am) ? pm.am : null;
    const split = (AM && !pm.perfMax) ? Math.max(0, Math.min(1, AM.netSplit)) : 0;
    const jitR = AM ? this._amJitter(AM) : 1;
    if (this._playReal('red', pan, P.nivel * s * (roce ? 0.85 : 1),
        this._sfxRate(s, P.tonoMin, P.tonoMax) * (1 - 0.2 * tz) * jitR, 0, s)) {
      if (roce) this.playNoise(0.09, 620, 0.9, 0.06 + 0.06 * tz, pan, 'bandpass');
      if (split > 0 && roce) {
        this.playNoise(0.008 + 0.010 * (1 - split), 3600 * jitR, 6,
          0.15 * s * split, pan, 'bandpass');
        this.playOsc(1900 * jitR, 1250, 0.010, 'square', 0.06 * s * split, pan);
      }
      if (split > 0 && !roce) {
        this.playOsc(150 * jitR, 95, 0.075, 'sine', 0.30 * s * s * split, pan);
      }
      return;
    }
    this.playOsc(210 * (1 - 0.18 * tz) * jitR, 150 * (1 - 0.18 * tz), 0.1 + 0.05 * tz,
      'sine', 0.35 * (1 - 0.25 * tz), pan);
    this.playNoise(0.06 + 0.04 * tz, 420 + 300 * tz, 1, 0.25 * (1 - 0.3 * tz), pan, 'lowpass');
    if (roce) this.playNoise(0.09, 620, 0.9, 0.05 + 0.06 * tz, pan, 'bandpass');
    if (split > 0 && roce) {
      this.playNoise(0.008 + 0.010 * (1 - split), 3600 * jitR, 6,
        0.13 * s * split, pan, 'bandpass');
    } else if (split > 0) {
      this.playOsc(150 * jitR, 95, 0.07, 'sine', 0.26 * s * s * split, pan);
    }
  }
  thud(pan, strength) {
    const P = CONFIG_AUDIO.sfx.suelo;   // r59: la fila MANDA
    const s = Math.max(P.piso, Math.min(1, strength));
    // r62: muestra real del suelo (knock sordo); los muros caen aquí
    if (this._playReal('suelo', pan, P.nivel * s,
        this._sfxRate(s, P.tonoMin, P.tonoMax), 0, s)) return;
    this.playOsc(140, 90, 0.09, 'sine', 0.28 * s, pan);
  }
  /** SON13 · fase 302 · el LANZAMIENTO del saque es MUDO — el dueño:
   *  «cuando en el saque se lanza la pelota al aire no tiene ningún sentido
   *  que suene el golpe de la pala, este suena cuando realmente se golpea,
   *  no cuando se lanza la bola al aire». El GOLPE real del saque suena por
   *  paddle() — la misma pala = bote de la gama con goma que el rally
   *  (_playReal 'pala'). Ni ruido ni muestra aparte: nada suena al lanzar. */
  serve() { /* el toss no golpea nada — mudo (SON13) */ }
  /** Pitido corto del punto muerto del saque (señal para golpear). */
  tick() { this.playOsc(1320, 1150, 0.05, 'sine', 0.22, 0); }

  /** BLOC1 · PARTE 3.3 · SWISH de pala en swings rápidos: soplido corto de
   *  AIRE FILTRADO (bandpass suave con barrido ascendente-descendente) que
   *  firma la aceleración de muñeca/brazo. k ∈ [0,1] = intensidad sobre el
   *  umbral (6.5 m/s en c12); el antirrebote (≥ 140 ms) lo guarda c12 con
   *  _swishT — aquí sólo suena. Sutil: aire, no disparo (0.045–0.12 gain). */
  swish(pan, k = 0.5) {
    try {
      this.kick();
      if (!this.ctx || !this.noiseBuffer) return;
      const dest = this.panNode(pan);
      if (!dest) return;
      const t = this.ctx.currentTime;
      const dur = 0.16 + 0.06 * k;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.1;
      bp.frequency.setValueAtTime(500 + 300 * k, t);
      bp.frequency.exponentialRampToValueAtTime(1600 + 900 * k, t + dur * 0.55);
      bp.frequency.exponentialRampToValueAtTime(500, t + dur);
      const g = this.ctx.createGain();
      const gv = 0.045 + 0.075 * k;
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(gv, t + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(bp); bp.connect(g); g.connect(dest);
      src.start(t); src.stop(t + dur + 0.02);
      src.onended = () => {
        try { src.disconnect(); } catch (e) { /* */ }
        try { bp.disconnect(); } catch (e) { /* */ }
        try { g.disconnect(); } catch (e) { /* */ }
      };
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
  }

  /* ---------- SFX DE PERSONALIDAD DEL RIVAL (ARCADE) ----------
   * Cada estado del personaje del campeonato tiene su propia voz.
   * v2.35: síntesis con FORMANTES (glotis de sierra + 2 bandpass por
   * vocal) — suena a VOZ, no a bleeps — y bus de voz más presente (x1.6).
   * Si el campeonato declara archivos en el manifest ("sounds"), esos
   * data URLs se decodifican y suenan EN SU LUGAR (fallback: síntesis).
   * El audio NUNCA rompe el bucle del juego (todo dentro de try/catch). */
  /** MJ1b · SONIDO DE FIN DE PARTIDA (petición del dueño): al abrir el
   *  panel FIN1 suena una FANFARRIA de victoria o un trombón triste de
   *  derrota — acorde a cada estado. Mismo lenguaje sintético que
   *  rivalSfx (blip sobre el bus de efectos, kick dentro del gesto) pero
   *  SIN la voz del rival: es el sonido del RESULTADO del jugador. */
  finSfx(win) {
    try {
      this.kick();
      if (!this.ctx || !this.master) return;
      const nowMs = Date.now();
      if (this._finSfxLast && nowMs - this._finSfxLast < 2000) return;
      this._finSfxLast = nowMs;
      const out = this.panNode(0);
      if (!out) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const bus = ctx.createGain();
      bus.gain.value = 1.5;
      bus.connect(out);
      // blip con envolvente (dos mesetas: ataque rápido + cuerpo)
      const blip = (t, f0, f1, dur, type, gain) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type || 'square';
        osc.frequency.setValueAtTime(Math.max(20, f0), t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.002, gain), t + 0.02);
        g.gain.setValueAtTime(Math.max(0.002, gain), t + dur * 0.6);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g); g.connect(bus);
        osc.start(t); osc.stop(t + dur + 0.03);
      };
      const rush = (t, dur, freq, q, gain) => {
        if (!this.noiseBuffer) return;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = Math.max(40, freq);
        f.Q.value = q;
        const g = ctx.createGain();
        g.gain.setValueAtTime(Math.max(0.001, gain), t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f); f.connect(g); g.connect(bus);
        src.start(t); src.stop(t + dur + 0.02);
      };
      if (win) {
        // FANFARRIA: ta·ta·ta·DAAA ascendente (lenguaje 'present' del
        // dueño, granado a cinco notas con borde grave y platillo final)
        blip(now, 392, 392, 0.10, 'triangle', 0.09);
        blip(now, 523, 523, 0.13, 'square', 0.10);
        blip(now + 0.15, 659, 659, 0.13, 'square', 0.10);
        blip(now + 0.30, 784, 784, 0.13, 'square', 0.10);
        blip(now + 0.45, 1046, 1046, 0.55, 'square', 0.11);
        blip(now + 0.45, 784, 784, 0.55, 'square', 0.05);
        rush(now + 0.45, 0.45, 6500, 0.7, 0.05);
      } else {
        // trombón triste «va·va·vaaah» descendente (el caso 'sad' del
        // catálogo del dueño — derrota con su aire propio)
        blip(now, 392, 370, 0.26, 'triangle', 0.15);
        blip(now + 0.3, 330, 300, 0.26, 'triangle', 0.15);
        blip(now + 0.6, 262, 185, 0.55, 'triangle', 0.16);
      }
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
  }

  rivalSfx(kind, opts) {
    try {
      this.kick();
      if (!this.ctx || !this.master) return;
      if (!kind) return;
      const force = !!(opts && opts.force);
      // r254 · FLUID2 · silencio en el rally: el parloteo espera al punto;
      // el aviso de superpoder es JUGABLE y pasa (v2.35 ya lo protegía).
      if (this._rallyQ && !force && kind !== 'powerup' && kind !== 'panic' &&
          kind !== 'taunt') return;
      // throttle: gap global + gap por tipo (las risas no se ametrallan)
      const nowMs = Date.now();
      const GAPS = { laugh: 1600, crazy: 3600, angry: 3600, surprised: 2200,
        sad: 3500, panic: 3500, taunt: 3000, victory: 4000, present: 4000,
        powerup: 1600 };
      if (!force && this._rivalLastG && nowMs - this._rivalLastG < 250 &&
          kind !== 'powerup') return;   // v2.35: el aviso de poder NUNCA se calla
      if (!force && this._rivalLast && nowMs - (this._rivalLast[kind] || 0) < (GAPS[kind] || 3000)) return;
      if (force && this._rivalLast && nowMs - (this._rivalLast[kind] || 0) < 150) return;
      this._rivalLastG = nowMs;
      this._rivalLast = this._rivalLast || {};
      this._rivalLast[kind] = nowMs;
      // override por archivo del campeonato (si existe, suena el archivo;
      // si ya falló su decodificación en ESTE ctx, cae a la síntesis)
      let url = '';
      try {
        url = (window.__PP_ARCADE_DATA && window.__PP_ARCADE_DATA.sounds &&
          window.__PP_ARCADE_DATA.sounds[kind]) || '';
      } catch { /* */ }
      this._rivalBufs = this._rivalBufs || {};
      const key = kind + '|' + url;
      const failedBuf = !!(url && this._rivalBufs[key] &&
        this._rivalBufs[key].ctx === this.ctx && this._rivalBufs[key].failed);
      if (url && !failedBuf) { this._playRivalBuffer(kind, url); return; }
      const out = this.panNode(0);
      if (!out) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      // r97 · VOZ DE PERSONALIDAD DEL RIVAL (petición del dueño): la perso-
      // nalidad del campeonato activo (manifest.rival.personalidad) TIÑE la
      // voz sintética — el AGRESIVO gruñe MÁS GRAVE y con más presencia, el
      // DEFENSIVO suena más agudo/suave, el neutro queda como siempre. Los
      // ARCHIVOS del manifest (sounds[kind], canal de abajo) NO se tocan:
      // el arte del módulo manda; esto sólo personaliza el respaldo
      // sintético que suena cuando no hay archivo. El modulador lo publica
      // el champloader (window.__PP_CHAMP_PERS) al lanzar el campeonato.
      let PM = 1, GM = 1;
      try {
        const pers = (typeof window !== 'undefined') && window.__PP_CHAMP_PERS;
        if (pers && pers.agresividad != null) {
          const ag = Math.max(1, Math.min(5, +pers.agresividad || 3)) - 3;  // -2..+2
          PM = 1 - ag * 0.11;   // agresivo ×0,78 (grave) · defensivo ×1,22 (agudo)
          GM = 1 + ag * 0.10;   // agresivo más presente
        }
      } catch (eP) { /* */ }
      // v2.35: bus de voz del rival — más presencia que el resto de SFX
      const bus = ctx.createGain();
      bus.gain.value = 1.6;
      bus.connect(out);
      // blip del rival: oscilador con envolvente, opcionalmente filtrado
      const blip = (t, f0, f1, dur, type, gain, lp) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(Math.max(20, f0 * PM), t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * PM), t + dur);
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.002, gain * GM), t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g);
        if (lp) {
          const f = ctx.createBiquadFilter();
          f.type = 'lowpass';
          f.frequency.value = lp;
          g.connect(f); f.connect(bus);
        } else {
          g.connect(bus);
        }
        osc.start(t); osc.stop(t + dur + 0.03);
      };
      // ráfaga de ruido filtrado (siseos, platillos, gruñido sucio)
      const rush = (t, dur, freq, q, gain, type) => {
        if (!this.noiseBuffer) return;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = type || 'bandpass';
        f.frequency.value = Math.max(40, freq * PM);
        f.Q.value = q;
        const g = ctx.createGain();
        g.gain.setValueAtTime(Math.max(0.001, gain * GM), t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f); f.connect(g); g.connect(bus);
        src.start(t); src.stop(t + dur + 0.02);
      };
      // v2.35: sílaba CANTADA con formantes — glotis (sierra con contorno
      // de tono) filtrada por 2 formantes de la vocal + cuerpo apagado.
      // Es lo que hace que suene a risa humana y no a robot.
      const FORMANTS = { a: [780, 1240], e: [540, 1900], i: [330, 2400],
        o: [500, 900], u: [360, 700] };
      const vox = (t, dur, f0, f1, vow, gain) => {
        const gl = ctx.createOscillator();
        gl.type = 'sawtooth';
        gl.frequency.setValueAtTime(Math.max(60, f0 * PM), t);
        gl.frequency.exponentialRampToValueAtTime(Math.max(60, f1 * PM), t + dur);
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.001, t);
        env.gain.exponentialRampToValueAtTime(Math.max(0.002, gain * GM), t + Math.min(0.035, dur * 0.35));
        env.gain.setValueAtTime(Math.max(0.002, gain * GM), t + dur * 0.6);
        env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        const F = FORMANTS[vow] || FORMANTS.a;
        for (let fi = 0; fi < 2; fi++) {
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = F[fi];
          bp.Q.value = fi === 0 ? 6.5 : 9;
          const bg = ctx.createGain();
          bg.gain.value = fi === 0 ? 1.0 : 0.5;
          gl.connect(bp); bp.connect(bg); bg.connect(bus);
        }
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 950;
        const lg = ctx.createGain();
        lg.gain.value = 0.35;
        gl.connect(lp); lp.connect(lg); lg.connect(bus);
        gl.start(t); gl.stop(t + dur + 0.03);
      };
      switch (kind) {
        case 'present': {
          // fanfarria de circo: arpegio C-E-G-C + platillo
          blip(now, 523, 523, 0.12, 'square', 0.10);
          blip(now + 0.13, 659, 659, 0.12, 'square', 0.10);
          blip(now + 0.26, 784, 784, 0.12, 'square', 0.10);
          blip(now + 0.39, 1046, 1046, 0.34, 'square', 0.11);
          rush(now + 0.39, 0.4, 6500, 0.7, 0.05);
          break;
        }
        case 'laugh': {
          // risa burlona "¡je, je, jeee!" — sílabas REALES de voz
          vox(now, 0.15, 305, 250, 'e', 0.9);
          vox(now + 0.17, 0.15, 288, 236, 'e', 0.9);
          vox(now + 0.34, 0.15, 302, 246, 'e', 0.85);
          vox(now + 0.52, 0.42, 275, 148, 'e', 1.0);
          break;
        }
        case 'crazy': {
          // risa loca: carcajada "ja-ja-ja" que SE ACELERA y SUBE de tono
          let t = now;
          for (let i = 0; i < 7; i++) {
            const f = 215 + i * 38;
            vox(t, 0.12, f, f * 0.86, 'a', 0.8 + i * 0.045);
            t += 0.15 - i * 0.012;
          }
          rush(t, 0.3, 5200, 0.8, 0.05);
          break;
        }
        case 'angry': {
          // gruñido grave con temblor (LFO en la ganancia) + voz airada
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          const lfo = ctx.createOscillator();
          const lg = ctx.createGain();
          const lp = ctx.createBiquadFilter();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(96, now);
          osc.frequency.exponentialRampToValueAtTime(66, now + 0.85);
          lp.type = 'lowpass'; lp.frequency.value = 420;
          g.gain.setValueAtTime(0.001, now);
          g.gain.exponentialRampToValueAtTime(0.24, now + 0.05);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
          lfo.frequency.value = 11; lg.gain.value = 0.09;
          lfo.connect(lg); lg.connect(g.gain);
          osc.connect(lp); lp.connect(g); g.connect(bus);
          osc.start(now); osc.stop(now + 0.95);
          lfo.start(now); lfo.stop(now + 0.95);
          rush(now, 0.55, 260, 0.8, 0.10, 'lowpass');
          vox(now + 0.12, 0.5, 150, 118, 'o', 0.5);
          break;
        }
        case 'surprised': {
          // "¡Oh!" — vocal con caída real de tono + aire al principio
          rush(now, 0.07, 2400, 0.6, 0.05);
          vox(now + 0.04, 0.34, 350, 165, 'o', 1.0);
          break;
        }
        case 'sad': {
          // trombón triste "va·va·vaaah" descendente
          blip(now, 392, 370, 0.26, 'triangle', 0.15);
          blip(now + 0.3, 330, 300, 0.26, 'triangle', 0.15);
          blip(now + 0.6, 262, 185, 0.55, 'triangle', 0.16);
          break;
        }
        case 'panic': {
          // "wah wah wah wah" agitado + aleteo de ruido
          for (let i = 0; i < 4; i++) {
            const f = i % 2 === 0 ? 520 : 385;
            blip(now + i * 0.16, f, f * 0.85, 0.13, 'square', 0.10, 1500);
          }
          rush(now + 0.62, 0.35, 3800, 0.9, 0.04);
          break;
        }
        case 'taunt': {
          // "ña·ña·ña·ña" burlona de patio de colegio (voz)
          vox(now, 0.11, 400, 392, 'e', 0.7);
          vox(now + 0.13, 0.11, 336, 330, 'i', 0.7);
          vox(now + 0.26, 0.11, 400, 392, 'e', 0.7);
          vox(now + 0.39, 0.2, 336, 295, 'i', 0.78);
          break;
        }
        case 'victory': {
          // fanfarria del vencedor + dos "je je" de desprecio
          blip(now, 392, 392, 0.16, 'square', 0.11);
          blip(now + 0.15, 523, 523, 0.16, 'square', 0.11);
          blip(now + 0.3, 659, 659, 0.16, 'square', 0.11);
          blip(now + 0.45, 784, 784, 0.5, 'square', 0.12);
          rush(now + 0.45, 0.5, 6800, 0.7, 0.05);
          vox(now + 0.98, 0.15, 300, 248, 'e', 0.8);
          vox(now + 1.15, 0.15, 300, 232, 'e', 0.8);
          break;
        }
        case 'powerup': {
          // v2.35: ¡SUPER PODER! — riser ascendente + destello + "¡ah!"
          blip(now, 190, 780, 0.34, 'sawtooth', 0.17, 3200);
          blip(now + 0.3, 660, 1320, 0.3, 'square', 0.13);
          rush(now + 0.28, 0.45, 6000, 0.7, 0.06);
          vox(now + 0.42, 0.32, 420, 540, 'a', 0.95);
          break;
        }
        default: break;
      }
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
  }

  /** v2.34: override del SFX por ARCHIVO (data URL del campeonato).
   *  Decodifica una vez por tipo+contexto y la reproduce; si falla el
   *  decode, la síntesis procedural queda como respaldo. */
  _playRivalBuffer(kind, url) {
    try {
      this.kick();
      if (!this.ctx) return;
      this._rivalBufs = this._rivalBufs || {};
      const key = kind + '|' + url;
      const actx = this.ctx;
      let cached = this._rivalBufs[key];
      if (cached && cached.ctx !== actx) {
        delete this._rivalBufs[key];
        cached = null;
      }
      const play = (buf) => {
        try {
          if (!this.ctx || !this.master) return;
          if (this.ctx.state !== 'running') {
            const cW = this.ctx;
            const wake = () => {
              try {
                if (cW.state === 'running') {
                  cW.removeEventListener('statechange', wake);
                  play(buf);
                }
              } catch { /* */ }
            };
            try { cW.addEventListener('statechange', wake); } catch { /* */ }
            return;
          }
          const out = this.panNode(0);
          if (!out) return;
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          const g = this.ctx.createGain();
          g.gain.value = 1.0;   // v2.35: las voces de archivo, bien presentes
          src.connect(g); g.connect(out);
          src.start();
        } catch { /* */ }
      };
      if (cached && cached.ctx === actx && cached.buf) { play(cached.buf); return; }
      if (cached && (cached.busy || cached.failed)) return;
      const entry = { ctx: actx, buf: null, busy: true };
      this._rivalBufs[key] = entry;
      fetch(url)
        .then((r) => { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); })
        .then((ab) => actx.decodeAudioData(ab.slice(0)))
        .then((buf) => {
          if (this._rivalBufs[key] === entry) {
            entry.buf = buf; entry.busy = false; play(buf);
          } else if (this.ctx === actx) {
            play(buf);
          }
        })
        .catch(() => {
          if (this._rivalBufs[key] !== entry) return;
          entry.busy = false; entry.failed = true; this.rivalSfxSynth(kind);
        });
    } catch { /* */ }
  }

  /** RISA1 · fase 347 · «puntoperdido.mp3» — encargo del dueño: «para todos
   *  los campeonatos cuando el rival pierde un punto debe soltar el sonido
   *  puntoperdido.mp3». One-shot por ARCHIVO (assets/puntoperdido.mp3 del
   *  árbol — el MP3 que subió el dueño) con el patrón de la casa
   *  (_playRivalBuffer): caché POR AudioContext (la Quest reconstruye el
   *  ctx en vuelo → si cambió, se re-decodifica con el vivo — la misma
   *  lección RISA1 del SDK), ganancia presente por el bus de efectos y
   *  throttle propio de 1,6 s (puntos rápidos seguidos no se ametrallan).
   *  Sin archivo (falta/404) queda en silencio sin romper el frame. Lo
   *  dispara el núcleo al cerrar un punto del campeonato activo a favor
   *  del jugador (gemelo del dispatch en c12/monolito). */
  puntoPerdido() {
    try {
      if (!this.ctx) return;
      const now = performance.now();
      if (now - (this._lastPuntoPerdido || 0) < 1600) return;
      this._lastPuntoPerdido = now;
      this.kick();
      const play = (buf) => {
        try {
          if (!this.ctx || !this.master) return;
          const out = this.panNode(0);
          if (!out) return;
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          const g = this.ctx.createGain();
          g.gain.value = 0.9;
          src.connect(g); g.connect(out);
          src.start();
        } catch { /* */ }
      };
      const cached = this._ppPuntoBuf;
      if (cached && cached.ctx === this.ctx && cached.buf) { play(cached.buf); return; }
      if (cached && (cached.busy || cached.failed)) return;
      const entry = { ctx: this.ctx, buf: null, busy: true };
      this._ppPuntoBuf = entry;
      fetch(new URL('assets/puntoperdido.mp3', location).href)
        .then((r) => { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); })
        .then((ab) => this.ctx.decodeAudioData(ab))
        .then((buf) => { entry.buf = buf; entry.busy = false; play(buf); })
        .catch(() => { entry.busy = false; entry.failed = true; });
    } catch { /* el audio nunca rompe el frame */ }
  }

  /** v2.34: ruta de síntesis DIRECTA (sin throttles ni overrides) usada
   *  como respaldo cuando un archivo del campeonato no se pudo decodificar. */
  rivalSfxSynth(kind) {
    try {
      this._rivalLast = this._rivalLast || {};
      this._rivalLast[kind] = 0;   // permite reintentar el sonido ya throttled
      this.rivalSfx(kind);
    } catch { /* */ }
  }

  point(win) {
    if (win) {
      this.playOsc(660, 660, 0.12, 'sine', 0.3, -0.3);
      window.setTimeout(() => this.playOsc(880, 880, 0.18, 'sine', 0.3, -0.3), 110);
    } else {
      this.playOsc(440, 440, 0.12, 'sine', 0.28, 0.3);
      window.setTimeout(() => this.playOsc(330, 330, 0.2, 'sine', 0.28, 0.3), 110);
    }
  }

  /** FANFARRIA de fin de partido.
   *  Victoria: arpegio mayor ascendente (C5-E5-G5) + acorde final brillante
   *  con capa de octava y platillo -> "¡ta-da!".
   *  Derrota: "trombón triste" descendente (bend hacia abajo + lowpass). */
  fanfare(win) {
    try {
      this.kick();
      if (!this.ctx || !this.master) return;
      const t0 = this.ctx.currentTime + 0.06;
      const seq = win
        ? [
            [523.25, 0.00, 0.17, 0.30],
            [659.25, 0.14, 0.17, 0.30],
            [783.99, 0.28, 0.17, 0.32],
            [1046.50, 0.42, 0.75, 0.34],
            [1318.51, 0.42, 0.75, 0.20],
            [1567.98, 0.62, 0.55, 0.14],
          ]
        : [
            [329.63, 0.00, 0.32, 0.28],
            [293.66, 0.32, 0.32, 0.28],
            [261.63, 0.64, 0.32, 0.28],
            [246.94, 0.96, 0.32, 0.26],
            [220.00, 1.28, 0.95, 0.30],
          ];
      for (const [f, dt, dur, vol] of seq) {
        const t = t0 + dt;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = win ? 'triangle' : 'sawtooth';
        o.frequency.setValueAtTime(f, t);
        if (!win) o.frequency.linearRampToValueAtTime(f * 0.93, t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.02);
        g.gain.setValueAtTime(vol, t + Math.max(0.03, dur - 0.07));
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        o.connect(g);
        const FX = this.fxBus || this.master;   // r95: la fanfarria es EFECTO
        if (win) {
          g.connect(FX);
        } else {
          const lp = this.ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 900;
          g.connect(lp); lp.connect(FX);
        }
        o.start(t); o.stop(t + dur + 0.05);
        if (win) {
          // capa de brillo una octava arriba
          const o2 = this.ctx.createOscillator();
          const g2 = this.ctx.createGain();
          o2.type = 'sine';
          o2.frequency.setValueAtTime(f * 2, t);
          g2.gain.setValueAtTime(0.0001, t);
          g2.gain.linearRampToValueAtTime(vol * 0.32, t + 0.02);
          g2.gain.linearRampToValueAtTime(0.0001, t + dur);
          o2.connect(g2); g2.connect(this.fxBus || this.master);   // r95: EFECTO
          o2.start(t); o2.stop(t + dur + 0.05);
        }
      }
      if (win) this.playNoise(0.4, 6200, 0.7, 0.2, 0, 'highpass');
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
  }

  /** FASE P3 · Fanfarria épica de ascenso de división en la Escalera
   *  (y remate especial C7 cuando isCrown === true). */
  promoFanfare(isCrown) {
    try {
      this.kick();
      if (!this.ctx || !this.master) return;
      const FX = this.fxBus || this.master;
      const t0 = this.ctx.currentTime + 0.05;
      const seq = [
        [523.25, 0.00, 0.14, 0.28], // C5
        [659.25, 0.11, 0.14, 0.28], // E5
        [783.99, 0.22, 0.14, 0.30], // G5
        [987.77, 0.33, 0.16, 0.30], // B5
        [1046.50, 0.46, 0.72, 0.36], // C6
        [1318.51, 0.46, 0.72, 0.24], // E6
        [1567.98, 0.46, 0.72, 0.20], // G6
      ];
      if (isCrown) {
        seq.push([1567.98, 0.90, 0.22, 0.30]); // G6
        seq.push([2093.00, 1.06, 0.95, 0.36]); // C7
        seq.push([1318.51, 1.06, 0.95, 0.20]); // E6
      }
      for (const [f, dt, dur, vol] of seq) {
        const t = t0 + dt;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.02);
        g.gain.setValueAtTime(vol, t + Math.max(0.03, dur - 0.08));
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(FX);
        o.onended = () => {
          try { o.disconnect(); } catch (e) { /* */ }
          try { g.disconnect(); } catch (e) { /* */ }
        };
        o.start(t); o.stop(t + dur + 0.05);
        // brillo en octava alta
        const o2 = this.ctx.createOscillator();
        const g2 = this.ctx.createGain();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(f * 2, t);
        g2.gain.setValueAtTime(0.0001, t);
        g2.gain.linearRampToValueAtTime(vol * 0.24, t + 0.02);
        g2.gain.linearRampToValueAtTime(0.0001, t + dur);
        o2.connect(g2); g2.connect(FX);
        o2.onended = () => {
          try { o2.disconnect(); } catch (e) { /* */ }
          try { g2.disconnect(); } catch (e) { /* */ }
        };
        o2.start(t); o2.stop(t + dur + 0.05);
      }
      this.playNoise(isCrown ? 0.65 : 0.45, 5800, 0.7, 0.18, 0, 'highpass');
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
  }

  /* ================= AMBIENTE DE TORNEO (v2.11) ================= */

  /** Activa/desactiva el ambiente (murmullo + aplausos + megafonía).
   *  Se guarda en localStorage para recordar la preferencia. */
  setAmbience(on) {
    this.ambience = !!on;
    try { localStorage.setItem('ppxr_amb_v1', this.ambience ? '1' : '0'); } catch { /* */ }
    if (!this.ambience) this.stopMurmur();
  }

  /** v2.22 · Conmutador del megáfono del marcador (chime + voz del narrador),
   *  persistente e independiente del ambiente de torneo.
   *  r232/SYNC1 · al CALLAR corta la locución EN VUELO (speechSynthesis,
   *  respaldo 2D) — el interruptor lo comparten Ajustes y la PLACA de la
   *  pared de atrás (gemela de la de la música), así que el corte vale
   *  para los dos caminos y el megáfono obedece al momento. */
  setVoice(on) {
    this.voice = !!on;
    try { localStorage.setItem('ppxr_voz_v1', this.voice ? '1' : '0'); } catch { /* */ }
    try {
      if (!this.voice && typeof window !== 'undefined' &&
          window.speechSynthesis && window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
      }
    } catch { /* el audio NUNCA rompe el juego */ }
  }

  /** Murmullo de público de fondo: bucle de ruido filtrado con vaivén lento.
   *  Se arranca al entrar en VR y se detiene al salir / apagar el ambiente. */
  startMurmur() {
    try {
      this.kick();
      this.ambWanted = true;   // v2.31: debe sobrevivir a un swap de contexto
      if (!this.ctx || !this.master || this._amb || !this.ambience) return;
      if (!this._ambBuffer) {
        const len = Math.floor(this.ctx.sampleRate * 2);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        let acc = 0;
        for (let i = 0; i < len; i++) {
          // ruido rosa "grumoso": media móvil = murmullo, no siseo
          acc = acc * 0.92 + (Math.random() * 2 - 1) * 0.08;
          d[i] = acc * 8;
        }
        this._ambBuffer = buf;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = this._ambBuffer;
      src.loop = true;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 520;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      g.gain.linearRampToValueAtTime(CONFIG_AUDIO.buses.murmullo.base,
        this.ctx.currentTime + CONFIG_AUDIO.buses.murmullo.entradaS);   // r59: dato
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.13;
      const lfoG = this.ctx.createGain();
      lfoG.gain.value = 0.02;
      lfo.connect(lfoG); lfoG.connect(g.gain);
      src.connect(lp); lp.connect(g); g.connect(this.ambBus || this.master);
      src.start();
      lfo.start();
      this._amb = { src, lfo, gain: g };
    } catch { /* nunca rompe el juego */ }
  }

  stopMurmur() {
    this.ambWanted = false;   // v2.31
    const amb = this._amb;
    if (!amb || !this.ctx) return;
    this._amb = null;
    try {
      const t = this.ctx.currentTime;
      amb.gain.gain.cancelScheduledValues(t);
      amb.gain.gain.setValueAtTime(amb.gain.gain.value, t);
      amb.gain.gain.linearRampToValueAtTime(0.0001,
        t + CONFIG_AUDIO.buses.murmullo.salidaS);   // r59: dato
      window.setTimeout(() => {
        try { amb.src.stop(); amb.lfo.stop(); } catch { /* ya parado */ }
      }, CONFIG_AUDIO.buses.murmullo.salidaS * 1000 + 100);
    } catch { /* */ }
  }

  /** APLAUSOS sintetizados: ruido con envolvente "espiky" aleatoria
   *  (cientos de micro-chasquidos = público aplaudiendo). big = ovación. */
  applause(big) {
    try {
      this.kick();
      if (!this.ctx || !this.master || !this.noiseBuffer || !this.ambience) return;
      if (![this.ctx.currentTime].every(Number.isFinite)) return;
      const t = this.ctx.currentTime + 0.02;
      const dur = big ? 2.6 : 1.15;
      const vol = big ? 0.5 : 0.3;
      for (let layer = 0; layer < (big ? 2 : 1); layer++) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1500 + Math.random() * 700;
        bp.Q.value = 0.55;
        const g = this.ctx.createGain();
        const N = 72;
        const curve = new Float32Array(N);
        for (let i = 0; i < N; i++) {
          const spiky = Math.random() < 0.55 ? Math.random() : Math.random() * 0.3;
          curve[i] = spiky;
        }
        // arranque rápido y cola que se apaga
        for (let i = 0; i < N; i++) {
          const f = i / (N - 1);
          curve[i] *= Math.min(1, f * 6) * (1 - f * f);
        }
        const t0 = t + layer * 0.18;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.setValueCurveAtTime(curve.map((v) => Math.max(0.0001, v * vol)), t0, dur * 0.82);
        g.gain.setValueAtTime(0.0001, t0 + dur * 0.82 + 0.01);
        g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
        const pan = this.ctx.createStereoPanner();
        pan.pan.value = layer === 0 ? -0.35 : 0.35;
        src.connect(bp); bp.connect(g); g.connect(pan); pan.connect(this.ambBus || this.master);
        src.start(t0);
        src.stop(t0 + dur + 0.15);
      }
    } catch { /* */ }
  }

  /** "Ohh" del público (red, bola fuera…): dos sierras graves con formantes
   *  de vocal, hinchándose y apagándose. Throttle interno de 3,5 s. */
  ohh() {
    try {
      const now = performance.now();
      if (now - this._lastOhh < 3500) return;
      this._lastOhh = now;
      this.kick();
      if (!this.ctx || !this.master || !this.ambience) return;
      const t = this.ctx.currentTime + 0.02;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.15, t + 0.24);
      g.gain.setValueAtTime(0.15, t + 0.42);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
      for (const [f0, fq, q] of [[112, 470, 2.2], [138, 920, 2.6]]) {
        const o = this.ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f0, t);
        o.frequency.linearRampToValueAtTime(f0 * 0.82, t + 0.95);
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = fq;
        bp.Q.value = q;
        o.connect(bp); bp.connect(g);
        o.start(t); o.stop(t + 1.05);
      }
      g.connect(this.ambBus || this.master);
    } catch { /* */ }
  }

  /* ---------- v2.20/2.27 · VOZ REAL DEL MEGÁFONO ----------
   * Meta Quest Browser NO reproduce speechSynthesis durante la sesión
   * inmersiva (en la pestaña 2D del escritorio sí). La voz del marcador
   * pasa a ser audio real (banco de voz Piper es-ES/en-US → Opus) por
   * WebAudio, la misma vía que ya se oye en el visor (efectos, chimes,
   * público). v2.27: el banco se elige según el idioma (VOICE_B64S) y se
   * puede recargar en caliente al cambiar de idioma (reloadVoice). */

  /** Banco de voz base64 del idioma activo (con respaldos por si falta). */
  _voiceBank() {
    const banks = (typeof VOICE_B64S !== 'undefined') ? VOICE_B64S
      : { es: (typeof __vozES() !== 'undefined' ? __vozES() : null), en: (typeof __vozEN() !== 'undefined' ? __vozEN() : null) };
    return banks[TLang()] || banks.es || banks.en || null;
  }

  /** v2.27: recarga del banco de voz (cambio de idioma en caliente). */
  reloadVoice() {
    if (this.ctx) this._loadVoice(this.ctx);
  }

  /** Decodifica el banco de voz del idioma activo para el contexto dado.
   *  v2.120: los AudioBuffer son válidos en CUALQUIER contexto — se
   *  decodifican UNA vez por idioma y se reusan en cada _wire().
   *  Normalización 0.60.
   *  r122 · BANCO POR WORKER — LA CURA DEL «BLOQUEO DE LAS PARTIDAS»
   *  (informe del dueño: «empezó cuando metimos los audios nuevos, antes
   *  jamás se había bloqueado una partida»). Hasta hoy este hilo hacía el
   *  fetch+JSON.parse de ~58 MB (c00), el atob+charCodeAt de ~77 MB de
   *  base64 EN UNA SOLA TAREA y disparaba TODAS las decodificaciones a la
   *  vez; el ctx de audio nace con el PRIMER GESTO («JUGAR») y la partida
   *  arrancaba dentro de la tormenta: imagen congelada. Ahora voz_worker.js
   *  hace fetch+parse+atob FUERA DEL HILO y entrega clips transferibles;
   *  aquí sólo queda decodeAudioData (fuera de hilo) y el escaneo de pico/
   *  recorte por pieza (~1-3 ms). El banco queda usable pieza a pieza (los
   *  planes con una pieza aún ausente cantan el chime sólo, unos segundos,
   *  y SOLO la primera sesión: la caché de idioma hace el resto instantáneo).
   *  Fallback SIN worker (file://, CSP estricta): la carga escalonada en el
   *  propio hilo — una pieza por tarea, jamás una ráfaga. */
  _loadVoice(ctx) {
    this.vb = null; this.vbGain = null; this.vbTrim = null; this.vbCtx = ctx;
    const BANK = this._voiceBank();
    const lang = TLang();
    const C = (this._voiceCache && this._voiceCache.lang === lang)
      ? this._voiceCache : null;
    if (C && C.bufs && C.bufs.size) {
      this.vb = C.bufs; this.vbGain = C.gains; this.vbTrim = C.trims;
      console.info('[Audio] banco de voz listo (caché ' + lang + ') ·',
        C.bufs.size, 'fragmentos');
      return;
    }
    const bank = new Map();
    const gains = new Map();
    const trims = new Map();
    // disponible DESDE YA: los planes van encontrando sus piezas según se
    // decodifican (una pieza ausente invalida el plan → chime sólo, sin
    // medias frases)
    this.vb = bank; this.vbGain = gains; this.vbTrim = trims;
    this._voiceJob = (this._voiceJob || 0) + 1;
    const job = this._voiceJob;
    const procesa = (k, buf, alTerminar) => {
      let ok = false;
      try {
        // r122 · TOMAS LARGAS (>8 s: las lonchas del paso de modos, 10-45 s)
        // SIN getChannelData: la realización a JS de ~17 MB de PCM costaba
        // 300-500 ms de hilo por pieza SOLO para alimentar los escaneos de
        // pico/recorte — en una toma larga el recorte (0,2-0,3 s de silencio
        // en cola) es irrelevante y las tomas salen normalizadas de fábrica
        // (VOZ2). El buffer queda opaco: coste CERO en el hilo principal.
        if (buf.duration > 8) {
          bank.set(k, buf);
          gains.set(k, 1);
          return true;
        }
        let peak = 0;
        const ch = buf.getChannelData(0);
        for (let i = 0; i < ch.length; i += 16) {
          const v = Math.abs(ch[i]);
          if (v > peak) peak = v;
        }
        bank.set(k, buf);
        gains.set(k, peak > 1e-4 ? Math.min(2.4, Math.max(0.35, 0.6 / peak)) : 1);
        // v2.22 · RECORTE DE SILENCIOS: Piper deja ~0,1-0,3 s de silencio
        // a cada lado de cada fragmento; al encadenarlos se acumulaba una
        // pausa artificial (el "corte" antes de la segunda cifra).
        try {
          const sr = buf.sampleRate || 44100;
          const thr = Math.max(0.012, peak * 0.07);   // umbral relativo al pico
          const n = ch.length;
          let i0 = 0, i1 = n - 1;
          while (i0 < n && Math.abs(ch[i0]) < thr) i0++;
          while (i1 > i0 && Math.abs(ch[i1]) < thr) i1--;
          if (i1 > i0) {
            const t0 = Math.max(0, i0 / sr - 0.010);   // pre-roll corto
            const t1 = Math.min(buf.duration, i1 / sr + 0.030); // cola natural
            if (t1 - t0 > 0.04) trims.set(k, [t0, t1]);
          }
        } catch { /* sin recorte: se reproduce el buffer entero */ }
        ok = true;
      } catch { /* pieza mal herida: se omite */ }
      if (alTerminar) alTerminar();
      return ok;
    };
    const termina = () => {
      if (job !== this._voiceJob || this.vbCtx !== ctx) return;
      if (bank.size) {
        this._voiceCache = { lang, bufs: bank, gains, trims };
        // r122 · SIN evento pp-voz-lista aquí: el propio motor escucha ese
        // evento con reloadVoice() (línea de arriba) — dispararlo desde la
        // carga sería un bucle infinito de recargas. El evento era el aviso
        // de c00; ahora el motor ES el cargador.
        console.info('[Audio] banco de voz listo (' + lang + ') ·',
          bank.size, 'fragmentos · por worker · escalonado');
      }
    };
    // ——— CAMINO WORKER (el normal en la web) ———
    let w = null;
    try {
      if (typeof Worker !== 'undefined' && typeof location !== 'undefined' &&
          /^https?:$/.test(location.protocol)) {
        // r122 · el worker de una carga ANTERIOR (cambio de idioma en
        // caliente) muere aquí: dos workers no deben difundir a la vez
        try { if (this._vozWorker) this._vozWorker.terminate(); } catch { /* */ }
        this._vozWorker = null;
        const urlW = new URL('modules/voz_worker.js', location).href;
        const urlBanco = new URL('assets/audio/voz_' + lang + '.json', location).href;
        w = new Worker(urlW);
        this._vozWorker = w;
        w.onmessage = (eW) => {
          const d = eW.data || {};
          if (d.lang !== lang || job !== this._voiceJob) return;   // obsoleto
          if (d.claves) { this._voiceClaves = d.claves; return; }
          if (d.error) { console.warn('[Audio] worker de voz:', d.error); return; }
          if (d.fin) { termina(); try { w.terminate(); } catch { /* */ }
            if (this._vozWorker === w) this._vozWorker = null; return; }
          if (d.k && d.buf) {
            try {
              ctx.decodeAudioData(d.buf).then((buf) => {
                if (job !== this._voiceJob) return;
                procesa(d.k, buf);
              }, () => { /* pieza indecodificable: se omite */ });
            } catch { /* pieza perdida: se omite */ }
          }
        };
        w.onerror = () => {          // sin worker: fallback escalonado
          try { w.terminate(); } catch { /* */ }
          if (this._vozWorker === w) this._vozWorker = null;
          if (job === this._voiceJob) this._cargaEscalonada(ctx, lang, BANK,
            bank, gains, trims, job, procesa, termina);
        };
        w.postMessage({ url: urlBanco, lang });
        return;
      }
    } catch { /* cae al fallback */ }
    // ——— FALLBACK ESCALONADO (una pieza por tarea, sin ráfaga) ———
    this._cargaEscalonada(ctx, lang, BANK, bank, gains, trims, job,
      procesa, termina);
  }

  /** r122 · carga del banco en el PROPIO hilo cuando no hay worker: UNA
   *  pieza por tarea (setTimeout entre piezas) — ninguna tarea pasa de
   *  ~15 ms y el hilo nunca se para. Es el respaldo del camino worker. */
  _cargaEscalonada(ctx, lang, BANK, bank, gains, trims, job, procesa, termina) {
    if (!BANK || !ctx || !ctx.decodeAudioData) return;
    const keys = Object.keys(BANK);
    if (!keys.length) return;
    let i = 0;
    const paso = () => {
      if (job !== this._voiceJob || this.vbCtx !== ctx) return;  // obsoleta
      if (i >= keys.length) { termina(); return; }
      const k = keys[i++];
      try {
        const bin = atob(BANK[k]);                 // UNA pieza por tarea
        const ab = new Uint8Array(bin.length);
        for (let j = 0; j < bin.length; j++) ab[j] = bin.charCodeAt(j);
        try {
          ctx.decodeAudioData(ab.buffer.slice(0)).then((buf) => {
            if (job !== this._voiceJob) return;
            procesa(k, buf);
            setTimeout(paso, 0);                   // siguiente: OTRA tarea
          }, () => { if (job === this._voiceJob) setTimeout(paso, 0); });
        } catch { setTimeout(paso, 0); }
      } catch { setTimeout(paso, 0); }
    };
    setTimeout(paso, 0);
  }
  /** Normaliza texto para comparar: minúsculas, sin acentos ni signos. */
  _normVoice(s) {
    return String(s).toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  /** Texto del anuncio -> plan [{k, gap}] de fragmentos, o null si el
   *  texto no está cubierto por el banco (respaldo speechSynthesis).
   *  v2.27: patrones POR IDIOMA (el texto llega en el idioma activo); los
   *  planes resultantes usan claves compartidas es/en. */
  voicePlan(text) {
    try {
      const s = this._normVoice(text);
      if (!s) return null;
      // v2.23: gaps intra-frase MUY cortos — con el buffer compuesto el silencio
      // entre palabras es EXACTAMENTE este (sin colas de Piper añadidas).
      const P = (keys, gaps) => keys.map((k, i) => ({ k, gap: (gaps && gaps[i]) || 0.042 }));
      const lang = (typeof TLang === 'function') ? TLang() : 'es';
      const num = (v) => voiceNumPlan(v, lang);
      const full = (VOICE_FULL[lang] || VOICE_FULL.es)[s];
      if (full) return P(full);
      let m;
      if (lang === 'en') {
        // Achievement unlocked: <name>
        m = s.match(/^achievement unlocked (.+)$/);
        if (m) {
          const ach = (VOICE_ACH.en || {})[m[1]];
          return ach ? P(['logro_desbloqueado', ach], [0.18]) : null;
        }
        // Rally of <N> hits. New record!
        m = s.match(/^rally of (\d+) hits new record$/);
        if (m) {
          const n1 = num(m[1]);
          return n1 ? P(['rallye_de', ...n1, 'golpes', 'nuevo_record'], [0.03, 0.03, 0.26]) : null;
        }
        // <p> to <q>, serve for you / your opponent / the machine
        m = s.match(/^(\d+) to (\d+) serve for (you|your opponent|the machine)$/);
        if (m) {
          const n1 = num(m[1]);
          const n2 = num(m[2]);
          const who = m[3] === 'you' ? 'saque_para_ti'
            : m[3] === 'your opponent' ? 'saque_para_rival' : 'saque_para_maquina';
          return (n1 && n2) ? P([...n1, 'a', ...n2, who], [0.036, 0.036, 0.26]) : null;
        }
        // Victory! <p> to <q>
        m = s.match(/^victory (\d+) to (\d+)$/);
        if (m) {
          const n1 = num(m[1]);
          const n2 = num(m[2]);
          return (n1 && n2) ? P(['victoria', ...n1, 'a', ...n2], [0.1, 0.036, 0.036]) : null;
        }
        // Match for the machine / your opponent. <q> to <p>
        m = s.match(/^match for (the machine|your opponent) (\d+) to (\d+)$/);
        if (m) {
          const n1 = num(m[2]);
          const n2 = num(m[3]);
          const who = m[1] === 'your opponent' ? 'partido_para_rival' : 'partido_para_cpu';
          return (n1 && n2) ? P([who, ...n1, 'a', ...n2], [0.26, 0.036, 0.036]) : null;
        }
        return null;
      }
      // ---- castellano ----
      // ¡Logro desbloqueado: <nombre>!
      m = s.match(/^logro desbloqueado (.+)$/);
      if (m) {
        const ach = (VOICE_ACH.es || {})[m[1]];
        return ach ? P(['logro_desbloqueado', ach], [0.18]) : null;
      }
      // ¡Rallye de <N> golpes! Nuevo récord
      m = s.match(/^rallye de (\d+) golpes nuevo record$/);
      if (m) {
        const n1 = num(m[1]);
        return n1 ? P(['rallye_de', ...n1, 'golpes', 'nuevo_record'], [0.03, 0.03, 0.26]) : null;
      }
      // <p> a <q>, saque para ti / tu rival / la máquina
      m = s.match(/^(\d+) a (\d+) saque para (ti|tu rival|la maquina)$/);
      if (m) {
        const n1 = num(m[1]);
        const n2 = num(m[2]);
        const quien = m[3] === 'ti' ? 'saque_para_ti'
          : m[3] === 'tu rival' ? 'saque_para_rival' : 'saque_para_maquina';
        return (n1 && n2) ? P([...n1, 'a', ...n2, quien], [0.036, 0.036, 0.26]) : null;
      }
      // ¡Victoria! <p> a <q>
      m = s.match(/^victoria (\d+) a (\d+)$/);
      if (m) {
        const n1 = num(m[1]);
        const n2 = num(m[2]);
        return (n1 && n2) ? P(['victoria', ...n1, 'a', ...n2], [0.1, 0.036, 0.036]) : null;
      }
      // Partido para la CPU / tu rival. <p> a <q>
      m = s.match(/^partido para (la cpu|tu rival) (\d+) a (\d+)$/);
      if (m) {
        const n1 = num(m[2]);
        const n2 = num(m[3]);
        const quien = m[1] === 'tu rival' ? 'partido_para_rival' : 'partido_para_cpu';
        return (n1 && n2) ? P([quien, ...n1, 'a', ...n2], [0.26, 0.036, 0.036]) : null;
      }
      return null;
    } catch { return null; }
  }

  /** Locución del plan. v2.23 · BUFFER COMPUESTO: en lugar de encadenar N
   *  AudioBufferSourceNodes (cada frontera era un mini-corte audible en el
   *  visor — el "corte antes de la segunda cifra"), se COPIA cada fragmento
   *  (recortado por vbTrim, normalizado y con micro-fades de 4/9 ms para
   *  eliminar chasquidos en las juntas) dentro de UN solo AudioBuffer que se
   *  reproduce con UNA única fuente: cero discontinuidades de planificación,
   *  cifras fluidas y las pausas EXACTAS del plan. */
  speakPlan(plan) {
    try {
      if (!plan || !plan.length || !this.ctx || !this.master) return false;
      if (!this.vb || this.vbCtx !== this.ctx) return false;
      // r67 · UNA SOLA VOZ VIVA (el dueño: «el audio se superpone dos veces
      // en varios momentos de la explicación»): cada plan nuevo CANCELA el
      // anterior — antes las fuentes se apilaban (tutok + voz del paso
      // siguiente sonaban a la vez, y el STICK duplicaba). La última
      // locución SIEMPRE gana, en la academia y en el marcador.
      this._paraVoz();
      const sr = this.ctx.sampleRate;
      const HEAD = 0.34;                      // deja sonar el chime primero
      const items = [];
      let total = HEAD;
      for (const a of plan) {
        const buf = this.vb.get(a.k);
        if (!buf) return false;
        const tr = (this.vbTrim && this.vbTrim.get(a.k)) || null;
        const off = tr ? tr[0] : 0;
        const dur = tr ? Math.max(0.04, tr[1] - tr[0]) : buf.duration;
        const g = (this.vbGain && this.vbGain.get(a.k)) || 1;
        items.push({ buf, off, dur, g, gap: a.gap || 0.042 });
        total += dur + (a.gap || 0.042);
      }
      // r115 · CINTA DE SEGURIDAD: la mezcla es SÍNCRONA, muestra a muestra,
      // en el hilo principal (por eso un plan desbocado congelaría el frame:
      // el síntoma «congelado a ráfagas» del dueño hace sospechar de él).
      // r119 · TOPE 30→90 s: el plan de MODOS con las tomas del dueño suma
      // ~44,7 s recortados (65 s brutos; las viejas cabían en 30) — el guard
      // rechazaba el plan ENTERO y el paso de modos quedaba MUDO en ambos
      // idiomas (informe del dueño tras VOZ3). Sigue cortando planes
      // desbocados; coste medido de la mezcla: 57,5 ms (sonda r119).
      if (total > 90) return false;
      const n = Math.ceil((total + 0.12) * sr);
      const out = this.ctx.createBuffer(1, n, sr);
      const dst = out.getChannelData(0);
      const fIn = Math.max(1, Math.floor(0.004 * sr));
      const fOut = Math.max(1, Math.floor(0.009 * sr));
      let w = Math.floor(HEAD * sr);
      for (const it of items) {
        const src = it.buf.getChannelData(0);
        const r = it.buf.sampleRate / sr;     // re-muestreo lineal si difiere
        const i0 = Math.floor(it.off * it.buf.sampleRate);
        const len = Math.min(Math.floor(it.dur * it.buf.sampleRate), src.length - i0);
        for (let i = 0; i < len; i++) {
          const s = src[i0 + i] * it.g;
          let env = 1;
          if (i < fIn) env = i / fIn;         // fade-in: adiós los chasquidos
          const rem = len - 1 - i;
          if (rem < fOut) env = Math.min(env, rem / fOut);   // fade-out
          const wi = w + Math.round(i / r);
          if (wi >= 0 && wi < n) dst[wi] += s * env;
        }
        w += Math.round(len / r) + Math.floor(it.gap * sr);
      }
      this._voiceDur = Math.max(0.4, w / sr - HEAD);
      const g = this.ctx.createGain();
      g.gain.value = 1.12;                    // megáfono: por encima de la sala
      g.connect(this.master);
      // r119b · LA LOCUCIÓN LARGA SE SIRVE EN LONCHAS: en el casco del dueño
      // la locución de MODOS (~46 s en UNA sola BufferSource) se oía MUDA
      // mientras TODOS los planes cortos (<20 s) sonaban perfectos — el
      // pipeline de audio del visor no traga fuentes largas aunque el buffer
      // compuesto esté perfecto (coste de mezcla medido: 57,5 ms, aceptado).
      // La MISMA mezcla se programa en lonchas de ≤12 s con start(when,
      // offset, duration): costuras muestra-exactas POR CONSTRUCCIÓN (todo
      // sale del mismo buffer, cero regeneración) y cada fuente es tan corta
      // como las que el casco ya reproduce sin fallar. La cancelación r67
      // (última voz gana) para todas las lonchas vivas.
      const gen = this._vozGen = (this._vozGen || 0) + 1;
      const T0 = this.ctx.currentTime + 0.02;
      const LONCHA = 12;
      const slices = [];
      for (let off = 0; off < out.duration; off += LONCHA) {
        const s2 = this.ctx.createBufferSource();
        s2.buffer = out;
        s2.connect(g);
        s2.start(T0 + off, off, Math.min(LONCHA, out.duration - off));
        slices.push(s2);
      }
      this._vozSlices = slices;
      this._vozGain = g;
      this._vozSrc = null;                    // la verdad vive en _vozSlices
      const ultima = slices[slices.length - 1];
      ultima.onended = () => {
        if (this._vozGen === gen) this._vozSlices = null;
      };
      return true;
    } catch { return false; }
  }

  /** r119b · PARA LA VOZ VIVA: corta TODAS las lonchas del plan compuesto
   *  (antes una sola fuente _vozSrc), su ganancia compartida y el estado.
   *  Idempotente; la usan el arranque de un plan nuevo y callaVoz(). */
  _paraVoz() {
    this._vozGen = (this._vozGen || 0) + 1;
    try {
      for (const s of (this._vozSlices || [])) {
        try { s.onended = null; } catch (e0) { /* */ }
        try { s.stop(0); } catch (e1) { /* ya parada */ }
        try { s.disconnect(); } catch (e2) { /* */ }
      }
    } catch (e) { /* nunca rompe */ }
    try { if (this._vozGain) this._vozGain.disconnect(); } catch (e3) { /* */ }
    this._vozSlices = null;
    this._vozGain = null;
    this._vozSrc = null;
  }

  /** r70 · CALLA LA VOZ AHORA MISMO: corta el buffer compuesto vivo
   *  (_vozSrc) y cualquier respaldo de speechSynthesis. La academia la
   *  usa al SALIR (B/Y o JUGAR YA): el dueño salía al Hall con la voz
   *  sonando y esta terminaba allí («la voz sigue sonando y debe
   *  terminar»). Idempotente y a prueba de todo. */
  callaVoz() {
    this._paraVoz();
    try {
      const ss = window.speechSynthesis;
      if (ss && ss.speaking) ss.cancel();
    } catch (e3) { /* */ }
  }

  /** MEGAFONÍA del marcador: chime de torneo + voz ("5-3, saque para ti").
   *  v2.20: voz por WebAudio (clips del banco), audible en VR; si falta un
   *  fragmento o el banco no está listo, respaldo speechSynthesis (2D).
   *  v2.22: el conmutador del megáfono (audio.voice) lo silencia TODO
   *  (chime incluido), independiente del ambiente de torneo.
   *  v2.23: DUCKING — el ambiente (murmullo/aplausos) baja a un 24% durante
   *  la locución: las cifras se oyen con claridad total, sin ruido de fondo.
   *  Throttle de 6 s salvo force. */
  announce(text, force) {
    try {
      // r254 · FLUID2 · en rally el megáfono NO suena (silencio): la
      // locución se encola (tope 2, se pierde la vieja) y se suelta al
      // caer el punto; los `force` de red hablan siempre. ANTES del
      // throttle: la cola no consume el stamp de 6 s — la locución guarda
      // su turno para cuando suena de verdad.
      if (this._rallyQ && !force && this.voice) {
        this._colaRally = this._colaRally || [];
        if (this._colaRally.length < 2) this._colaRally.push(text);
        return;
      }
      const now = performance.now();
      if (!force && now - this._lastAnnounce < 6000) return;
      this._lastAnnounce = now;
      // v2.29: el megáfono SOLO depende de su propio interruptor — antes,
      // apagar el AMBIENTE silenciaba también la voz del marcador.
      // r232/SYNC1: la placa de la voz ES ese interruptor (audio.voice,
      // ppxr_voz_v1) — chime y locución, todo dentro de este early-return.
      if (!this.voice) return;
      const duckOn = () => {
        const b = this.ambBus;
        if (!b || !this.ctx) return;
        const t = this.ctx.currentTime;
        const gg = b.gain;
        gg.cancelScheduledValues(t);
        gg.setValueAtTime(Math.min(1, gg.value || 1), t);
        gg.linearRampToValueAtTime(0.24, t + 0.22);
      };
      const duckOff = (delay) => {
        const b = this.ambBus;
        if (!b || !this.ctx) return;
        // r254 · FLUID2 · si el rally sigue en silencio, el ducking NO
        // reactiva el ambiente al soltarse: vuelve a 0,0001 hasta el punto
        b.gain.setTargetAtTime(this._rallyQ ? 0.0001 : 1,
          this.ctx.currentTime + delay, 0.45);
      };
      this.playOsc(660, 660, 0.12, 'sine', 0.2, 0);
      window.setTimeout(() => this.playOsc(990, 990, 0.16, 'sine', 0.2, 0), 140);
      const plan = this.voicePlan(text);
      if (plan && this.speakPlan(plan)) {
        duckOn();
        duckOff(0.4 + (this._voiceDur || 2.5));
        return;
      }
      duckOn();
      duckOff(3.4);                       // respaldo: duración estimada
      const ss = window.speechSynthesis;
      if (!ss || typeof SpeechSynthesisUtterance === 'undefined') return;
      ss.cancel();
      const u = new SpeechSynthesisUtterance(String(text));
      // v2.27: idioma del respaldo según el selector
      const loc = (typeof TLang === 'function' && TLang() === 'en') ? 'en-US' : 'es-ES';
      u.lang = loc;
      u.rate = 0.98;
      u.pitch = 0.78;
      u.volume = 0.95;
      try {
        const v = ss.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith(loc.slice(0, 2)));
        if (v) u.voice = v;
      } catch { /* voz por defecto */ }
      ss.speak(u);
    } catch { /* */ }
  }
}

/* =====================================================================
 *  FÍSICA · integración semi-implícita con sub-pasos fijos (1/240 s),
 *  efecto (spin) con fuerza de Magnus, colisión barrida pala-bola (dos
 *  caras) y rebotes en TODA la mesa: cara superior, cantos, parte
 *  inferior y red.
 * ===================================================================== */


/* MOD90 · REGISTRO: export ES (arriba) + namespace globalThis. */
const PP_AUDIO_API = { GameAudio };
if (typeof globalThis !== 'undefined') {
  globalThis.PP_AUDIO = { init: initAudioEngine, api: PP_AUDIO_API };
  try { globalThis.GameAudio = GameAudio; } catch (e) { /* */ }
}
