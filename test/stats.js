import Client from '../index.js'
import commonTest from './common.js'
import fixtures from 'webtorrent-fixtures'
import fetch from 'cross-fetch-ponyfill'
import http from 'http'
import test from 'tape'
import { promisify } from 'util'

const peerId = Buffer.from('-WW0091-4ea5886ce160')
const unknownPeerId = Buffer.from('01234567890123456789')

function parseHtml (html) {
  const h1 = html.match(/<h1>(\d+) torrents \((\d+) active\)<\/h1>/)
  const peersAll = html.match(/Connected Peers: (\d+)/)
  const peersSeederOnly = html.match(/Peers Seeding Only: (\d+)/)
  const peersLeecherOnly = html.match(/Peers Leeching Only: (\d+)/)
  const peersSeederAndLeecher = html.match(/Peers Seeding &amp; Leeching: (\d+)/)
  const peersIPv4 = html.match(/IPv4 Peers: (\d+)/)
  const peersIPv6 = html.match(/IPv6 Peers: (\d+)/)
  return {
    torrents: h1 ? parseInt(h1[1], 10) : null,
    activeTorrents: h1 ? parseInt(h1[2], 10) : null,
    peersAll: peersAll ? parseInt(peersAll[1], 10) : null,
    peersSeederOnly: peersSeederOnly ? parseInt(peersSeederOnly[1], 10) : null,
    peersLeecherOnly: peersLeecherOnly ? parseInt(peersLeecherOnly[1], 10) : null,
    peersSeederAndLeecher: peersSeederAndLeecher ? parseInt(peersSeederAndLeecher[1], 10) : null,
    peersIPv4: peersIPv4 ? parseInt(peersIPv4[1], 10) : null,
    peersIPv6: peersIPv6 ? parseInt(peersIPv6[1], 10) : null
  }
}

test('server: get empty stats', t => {
  t.plan(10)

  commonTest.createServer(t, 'http', async (server, announceUrl) => {
    const url = announceUrl.replace('/announce', '/stats')

    let res
    try {
      res = await fetch(url)
    } catch (err) {
      t.error(err)
    }
    const data = Buffer.from(await res.arrayBuffer())

    const stats = parseHtml(data.toString())
    t.equal(res.status, 200)
    t.equal(stats.torrents, 0)
    t.equal(stats.activeTorrents, 0)
    t.equal(stats.peersAll, 0)
    t.equal(stats.peersSeederOnly, 0)
    t.equal(stats.peersLeecherOnly, 0)
    t.equal(stats.peersSeederAndLeecher, 0)
    t.equal(stats.peersIPv4, 0)
    t.equal(stats.peersIPv6, 0)

    server.close(() => { t.pass('server closed') })
  })
})

test('server: get empty stats with json header', t => {
  t.plan(10)

  commonTest.createServer(t, 'http', async (server, announceUrl) => {
    const opts = {
      url: announceUrl.replace('/announce', '/stats'),
      headers: {
        accept: 'application/json'
      }
    }
    let res
    try {
      res = await fetch(announceUrl.replace('/announce', '/stats'), opts)
    } catch (err) {
      t.error(err)
    }
    const stats = await res.json()

    t.equal(res.status, 200)
    t.equal(stats.torrents, 0)
    t.equal(stats.activeTorrents, 0)
    t.equal(stats.peersAll, 0)
    t.equal(stats.peersSeederOnly, 0)
    t.equal(stats.peersLeecherOnly, 0)
    t.equal(stats.peersSeederAndLeecher, 0)
    t.equal(stats.peersIPv4, 0)
    t.equal(stats.peersIPv6, 0)

    server.close(() => { t.pass('server closed') })
  })
})

test('server: get empty stats on stats.json', t => {
  t.plan(11)

  commonTest.createServer(t, 'http', async (server, announceUrl) => {
    let res
    try {
      res = await fetch(announceUrl.replace('/announce', '/stats.json'))
    } catch (err) {
      t.error(err)
    }
    const stats = await res.json()

    t.equal(stats.torrentNames.sourceUrl, 'https://archive.dos.zone/hashes.json')
    t.equal(res.status, 200)
    t.equal(stats.torrents, 0)
    t.equal(stats.activeTorrents, 0)
    t.equal(stats.peersAll, 0)
    t.equal(stats.peersSeederOnly, 0)
    t.equal(stats.peersLeecherOnly, 0)
    t.equal(stats.peersSeederAndLeecher, 0)
    t.equal(stats.peersIPv4, 0)
    t.equal(stats.peersIPv6, 0)

    server.close(() => { t.pass('server closed') })
  })
})

test('server: get leecher stats.json', t => {
  t.plan(10)

  commonTest.createServer(t, 'http', (server, announceUrl) => {
    // announce a torrent to the tracker
    const client = new Client({
      infoHash: fixtures.leaves.parsedTorrent.infoHash,
      announce: announceUrl,
      peerId,
      port: 6881
    })
    client.on('error', err => { t.error(err) })
    client.on('warning', err => { t.error(err) })

    client.start()

    server.once('start', async () => {
      let res
      try {
        res = await fetch(announceUrl.replace('/announce', '/stats.json'))
      } catch (err) {
        t.error(err)
      }
      const stats = await res.json()

      t.equal(res.status, 200)
      t.equal(stats.torrents, 1)
      t.equal(stats.activeTorrents, 1)
      t.equal(stats.peersAll, 1)
      t.equal(stats.peersSeederOnly, 0)
      t.equal(stats.peersLeecherOnly, 1)
      t.equal(stats.peersSeederAndLeecher, 0)
      t.equal(stats.clients.WebTorrent['0.91'], 1)

      client.destroy(() => { t.pass('client destroyed') })
      server.close(() => { t.pass('server closed') })
    })
  })
})

test('server: get leecher stats.json (unknown peerId)', t => {
  t.plan(10)

  commonTest.createServer(t, 'http', (server, announceUrl) => {
    // announce a torrent to the tracker
    const client = new Client({
      infoHash: fixtures.leaves.parsedTorrent.infoHash,
      announce: announceUrl,
      peerId: unknownPeerId,
      port: 6881
    })
    client.on('error', err => { t.error(err) })
    client.on('warning', err => { t.error(err) })

    client.start()

    server.once('start', async () => {
      let res
      try {
        res = await fetch(announceUrl.replace('/announce', '/stats.json'))
      } catch (err) {
        t.error(err)
      }
      const stats = await res.json()

      t.equal(res.status, 200)
      t.equal(stats.torrents, 1)
      t.equal(stats.activeTorrents, 1)
      t.equal(stats.peersAll, 1)
      t.equal(stats.peersSeederOnly, 0)
      t.equal(stats.peersLeecherOnly, 1)
      t.equal(stats.peersSeederAndLeecher, 0)
      t.equal(stats.clients.unknown['01234567'], 1)

      client.destroy(() => { t.pass('client destroyed') })
      server.close(() => { t.pass('server closed') })
    })
  })
})

test('server: stats use redirected torrent names and keep them on poll failure', async t => {
  t.plan(10)

  const infoHash = fixtures.leaves.parsedTorrent.infoHash
  const torrentName = 'torrents/leaves.torrent'
  const namesServer = http.createServer((req, res) => {
    if (req.url === '/archive/hashes.json') {
      res.writeHead(301, { Location: 'names.json' }).end()
    } else if (req.url === '/archive/names.json') {
      res.end(JSON.stringify({ [infoHash]: torrentName }))
    } else {
      res.writeHead(503).end('{}')
    }
  })
  await new Promise(resolve => namesServer.listen(0, '127.0.0.1', resolve))
  const namesOrigin = `http://127.0.0.1:${namesServer.address().port}`

  const [server, announceUrl] = await new Promise(resolve => {
    commonTest.createServer(t, {
      serverType: 'http',
      torrentNamesUrl: `${namesOrigin}/unavailable`
    }, (server, announceUrl) => resolve([server, announceUrl]))
  })
  const client = new Client({ infoHash, announce: announceUrl, peerId, port: 6881 })
  client.on('error', err => { t.error(err) })
  client.on('warning', err => { t.error(err) })

  try {
    const started = new Promise(resolve => server.once('start', resolve))
    client.start()
    await started
    await server._pollTorrentNames(`${namesOrigin}/archive/hashes.json`)
    const updatedAt = server._torrentNamesUpdatedAt
    t.ok(updatedAt > 0, 'a successful poll records the snapshot time')
    await server._pollTorrentNames()
    t.equal(server._torrentNamesUpdatedAt, updatedAt, 'a failed poll does not update the snapshot age')

    const jsonRes = await fetch(announceUrl.replace('/announce', '/stats.json'))
    const htmlRes = await fetch(announceUrl.replace('/announce', '/stats'))
    const stats = await jsonRes.json()
    const html = await htmlRes.text()
    const detail = stats.torrentDetails.find(x => x.infoHash === infoHash)

    t.equal(jsonRes.status, 200)
    t.ok(detail, 'torrent details should include infoHash entry')
    t.equal(detail?.infoHash, infoHash, 'infoHash should match torrent details entry')
    t.equal(detail?.torrentName, torrentName, 'torrentName should be present in stats.json')
    t.equal(htmlRes.status, 200)
    t.ok(html.includes(infoHash), 'stats html should include infoHash')
    t.ok(html.includes(`(${torrentName})`), 'stats html should include torrentName near infoHash')
  } finally {
    await promisify(client.destroy.bind(client))()
    await promisify(server.close.bind(server))()
    await promisify(namesServer.close.bind(namesServer))()
  }
  t.pass('servers closed')
})

test('server: stats cache at most 1,000 active swarms', t => {
  t.plan(7)

  commonTest.createServer(t, 'http', async (server, announceUrl) => {
    const createSwarm = promisify(server.createSwarm.bind(server))
    const announce = {
      type: 'http',
      event: 'started',
      addr: '127.0.0.1:6881',
      ip: '127.0.0.1',
      peer_id: peerId.toString('hex'),
      left: 0,
      numwant: 0
    }

    await createSwarm('0'.repeat(40))
    for (let index = 1; index <= 1001; index++) {
      const swarm = await createSwarm(index.toString(16).padStart(40, '0'))
      swarm.announce(announce, () => {})
      if (index === 1001) swarm.announce({ ...announce, addr: '127.0.0.1:6882' }, () => {})
    }

    const response = await fetch(announceUrl.replace('/announce', '/stats.json'))
    const body = await response.text()
    const stats = JSON.parse(body)
    t.equal(response.headers.get('access-control-allow-origin'), '*')
    t.equal(stats.torrents, 1002)
    t.equal(stats.activeTorrents, 1001)
    t.equal(stats.torrentDetails.length, 1000)
    t.equal(stats.torrentDetails[0].peersInSwarm, 2)

    await createSwarm('f'.repeat(40))
    const cached = await fetch(announceUrl.replace('/announce', '/stats'), {
      headers: { accept: 'application/json' }
    })
    t.equal(await cached.text(), body, 'both JSON routes use the cached response')

    server.close(() => { t.pass('server closed') })
  })
})

test('server: prune empty swarms without stats requests', t => {
  t.plan(4)

  commonTest.createServer(t, { serverType: 'http', stats: false }, async server => {
    const createSwarm = promisify(server.createSwarm.bind(server))
    const empty = await createSwarm('0'.repeat(40))
    const expired = await createSwarm('1'.repeat(40))
    const active = await createSwarm('2'.repeat(40))
    const announce = {
      type: 'http',
      event: 'started',
      addr: '127.0.0.1:6881',
      peer_id: peerId.toString('hex'),
      left: 0,
      numwant: 0
    }

    expired.announce(announce, () => {})
    expired.peers.maxAge = -1
    active.announce(announce, () => {})

    server._pruneSwarms()

    t.equal(server.torrents[empty.infoHash], undefined, 'removed the empty swarm')
    t.equal(server.torrents[expired.infoHash], undefined, 'removed the swarm with expired peers')
    t.equal(server.torrents[active.infoHash], active, 'retained the swarm with a live peer')
    server.close(() => { t.pass('server closed') })
  })
})
