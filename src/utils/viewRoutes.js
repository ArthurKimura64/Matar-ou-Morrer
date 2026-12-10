const VIEW_TO_PATH = {
  menu: "/",
  lobby: "/salas",
  selection: "/solo",
  builder: "/solo",
  sheet: "/solo",
  ranking: "/ranking",
  stats: "/estatisticas",
  profile: "/perfil",
  admin: "/admin",
  "admin-tests": "/testes"
}

const PATH_TO_VIEW = {
  "/": "menu",
  "/salas": "lobby",
  "/solo": "selection",
  "/ranking": "ranking",
  "/estatisticas": "stats",
  "/perfil": "profile",
  "/admin": "admin",
  "/testes": "admin-tests"
}

export function getRouteFromPath(pathname = "/") {
  const cleanPath = String(pathname || "/").replace(/\/+$/, "") || "/"

  const roomMatch = cleanPath.match(/^\/sala\/(\d{6})$/)
  if (roomMatch) {
    return { view: "menu", inviteRoomCode: roomMatch[1], isDirectSubroute: false }
  }

  if (cleanPath.startsWith("/admin")) {
    return { view: "admin", inviteRoomCode: "", isDirectSubroute: true }
  }

  const matchedView = PATH_TO_VIEW[cleanPath] || "menu"
  return {
    view: matchedView,
    inviteRoomCode: "",
    isDirectSubroute: matchedView !== "menu"
  }
}

export function getPathForView(view, roomId = null) {
  if (view === "room") {
    return roomId ? `/sala/${roomId}` : "/salas"
  }
  return VIEW_TO_PATH[view] || "/"
}