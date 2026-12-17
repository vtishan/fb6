function docLinkMoi(link, code) {
  if (typeof link === "string") {
    const url = URL.parse(link);
    if (url?.protocol === "https:" && ["m.me", "www.messenger.com", "messenger.com"].includes(url.hostname)) {
      return url.href;
    }
  }
  return typeof code === "string" && /^[A-Za-z0-9_-]+$/.test(code) ? `https://m.me/j/${code}/` : null;
}

module.exports = { docLinkMoi };
