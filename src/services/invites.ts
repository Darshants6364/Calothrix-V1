export function getInviteFromLocation() {
  return window.location.pathname.match(/^\/join\/([a-z0-9-]{6,40})\/?$/i)?.[1].toUpperCase() ?? '';
}
