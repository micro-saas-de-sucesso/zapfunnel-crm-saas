"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"

const GRUPOS: [string, string][] = [
  ["Rostos", "😀 😃 😄 😁 😅 😂 🤣 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😋 😛 😜 🤪 🤨 🧐 🤓 😎 🥳 😏 😒 😞 😔 😟 😕 🙁 😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤯 😳 🥵 🥶 😱 😨 😰 😥 🤗 🤔 🤭 🤫 😶 😐 😬 🙄 😯 😲 🥱 😴 🤤 😵 🤐 🤢 🤧 😷 🤒 🤕"],
  ["Gestos", "👍 👎 👌 ✌️ 🤞 🤟 🤙 👈 👉 👆 👇 ☝️ ✋ 👋 🤝 🙏 👏 🙌 💪 ✍️ 🫶 🤲 👀 🧠 🙋 🤷 🤦 🙅 🙆 💁"],
  ["Corações", "❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💯 💥 💫 ⭐ 🌟 ✨ 🔥"],
  ["Coisas", "🎉 🎊 🎁 🎂 🎈 🏆 🥇 ⚽ 🏀 🎮 🎵 🎬 📷 📞 📱 💻 📌 📍 📎 ✂️ 📅 📈 📉 💰 💵 💳 🛒 🛍️ 📦 🚚 🚗 🏍️ ✈️ 🏠 🏢 🔑 🔒 🔔 ⏰ ⌛ 📝 📄 ✅ ❌ ⚠️ ❓ ❗ ➕ 🔗"],
  ["Comida e natureza", "☕ 🍵 🍺 🍻 🥂 🍷 🍕 🍔 🍟 🌭 🥗 🍣 🍝 🍰 🍫 🍎 🍌 🍉 🍇 🥑 🌽 🐶 🐱 🐭 🐰 🦊 🐻 🐼 🦁 🐮 🐷 🐸 🐵 🐔 🌹 🌻 🌳 🌵 🌈 ☀️ 🌙 ☁️ 🌧️ ❄️"],
]
export const REACOES = ["👍", "❤️", "😂", "😮", "😢", "🙏"]

export function Emojis({ onEscolher }: { onEscolher: (e: string) => void }) {
  const [g, setG] = useState(0)
  return (
    <div className="w-[300px] max-w-[calc(100vw-2rem)]">
      <div className="flex gap-0.5 border-b border-border pb-1.5">{GRUPOS.map(([nome, l], i) => <button key={nome} type="button" onClick={() => setG(i)} aria-label={nome} title={nome} aria-pressed={g === i} className={cn("grid h-9 flex-1 place-items-center rounded-lg text-lg", g === i ? "bg-muted" : "opacity-60 hover:opacity-100")}>{l.split(" ")[0]}</button>)}</div>
      <div className="grid max-h-56 grid-cols-8 overflow-y-auto pt-1.5">{GRUPOS[g][1].split(" ").map((e) => <button key={e} type="button" onClick={() => onEscolher(e)} aria-label={e} className="grid aspect-square place-items-center rounded-lg text-xl hover:bg-muted">{e}</button>)}</div>
    </div>
  )
}
