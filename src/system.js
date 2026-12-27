// Which computer the page is open on, so that it offers the right file. Runs before the page is painted and writes
// data-system on it; styles.css then hides what is meant for others (data-for). Nothing of this is sent anywhere.
//   mac, intel, windows, linux   there is a file for it
//   winarm                       there is one, but it has not been tried on such a computer
//   nowindows, nolinux           no file: too old, 32-bit, or an ARM processor under Linux
//   other                        a phone, a tablet, or not known: the page shows every file
(() => {
  const root = document.documentElement

  function guess({ userAgent: ua = '', platform = '', maxTouchPoints: fingers = 0, userAgentData: data }) {
    if (data?.mobile || /Mobi|Android|iPhone|iPad|iPod|Tablet|Silk|Kindle|Windows Phone|Xbox|PlayStation|Tizen|Web0S|TV\b|CrOS/i.test(ua)) return 'other'
    // An iPad says that it is a Mac, and an Android phone asked for the desktop page that it is a Linux computer.
    if (/Macintosh/.test(ua)) return fingers > 1 ? 'other' : 'mac'
    if (/Windows NT/.test(ua)) return /Windows NT 1\d/.test(ua) && /Win64|WOW64|x64/.test(ua) ? 'windows' : 'nowindows'
    if (/Linux/.test(ua)) {
      const arm = /aarch|arm/i
      if (fingers && arm.test(platform)) return 'other'
      return /x86_64|amd64/i.test(ua) && !arm.test(platform) ? 'linux' : 'nolinux'
    }
    return 'other'
  }

  /** Chrome and Edge know the processor, but only say so when asked. */
  function better(kind, { architecture, bitness, platformVersion } = {}) {
    const arm = architecture === 'arm', small = bitness === '32'
    if (kind === 'mac') return architecture === 'x86' ? 'intel' : 'mac'
    if (kind === 'windows') return small || /^0\./.test(platformVersion) ? 'nowindows' : arm ? 'winarm' : 'windows'
    if (kind === 'linux') return arm || small ? 'nolinux' : 'linux'
    return kind
  }

  let own = guess(navigator), chosen = false
  const show = (kind) => { root.dataset.system = kind; document.dispatchEvent(new Event('system')) }

  /** `name` is mac, windows or linux. For the visitor's own system it is the kind they have, if there is a file for it. */
  function choose(name) {
    chosen = true
    show(name === 'mac' && own === 'intel' ? 'intel' : name === 'windows' && own === 'winarm' ? 'winarm' : name)
  }

  window.system = { choose }
  show(own)
  // A link such as /download/#windows chooses too.
  const asked = /^#(mac|windows|linux)$/.exec(location.hash)
  if (asked) choose(asked[1])
  navigator.userAgentData?.getHighEntropyValues?.(['architecture', 'bitness', 'platformVersion']).then((more) => {
    own = better(own, more)
    if (!chosen) show(own)
    else if (own === 'intel' && root.dataset.system === 'mac') show(own)
  }, () => {})
})()
