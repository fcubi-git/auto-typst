import { t } from '../i18n.js'

const conflict =
  'La rama ha cambiado. Revisa los cambios en GitHub o elige otra carpeta.'
const denied = 'Revisa los permisos del token y las reglas de la rama.'
const network =
  'No se pudo confirmar la operación. Comprueba GitHub antes de repetirla.'

export class InvalidToken extends Error {}

async function api(token, signal, path, body) {
  let response
  try {
    response = await fetch('https://api.github.com' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        Accept: 'application/vnd.github+json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
    })
  } catch {
    throw Error(t(network))
  }
  if (response.status === 401)
    throw new InvalidToken(t('Token incorrecto, caducado o revocado.'))
  if (
    response.status === 429 ||
    (response.headers.get('x-ratelimit-remaining') === '0' && !response.ok)
  )
    throw Error(t('Límite de GitHub alcanzado. Inténtalo más tarde.'))
  if (response.status === 403) throw Error(t(denied))
  if (!response.ok) throw Error(t(network) + ' (HTTP ' + response.status + ')')
  const result = await response.json().catch(() => null)
  if (!result) throw Error(t(network))
  if (result.errors?.length) {
    const stale = result.errors.some(
      (e) =>
        e.type === 'STALE_DATA' ||
        /expected.*(oid|head)|branch.*modified/i.test(e.message),
    )
    throw Error(t(stale ? conflict : denied))
  }
  return body ? result.data : result
}

export async function identity(token, signal) {
  const user = await api(token, signal, '/user')
  if (!user.login) throw Error(t(denied))
  return user.login
}

export async function repositories(token, signal) {
  const list = await api(token, signal, '/user/repos?per_page=100&sort=pushed')
  return list
    .filter((r) => r.permissions?.push !== false && !r.archived)
    .map((r) => r.full_name)
}

const repositoryQuery = `query Destination($owner:String!,$name:String!){
  repository(owner:$owner,name:$name){
    id nameWithOwner isPrivate isArchived viewerPermission
    defaultBranchRef{name}
    refs(refPrefix:"refs/heads/",first:100){nodes{name target{oid}}}
  }
}`
export async function destination(token, signal, repo) {
  if (!/^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+$/.test(repo))
    throw Error(t('Escribe propietario/repositorio.'))
  const [owner, name] = repo.split('/')
  const { repository } = await api(token, signal, '/graphql', {
    query: repositoryQuery,
    variables: { owner, name },
  })
  if (
    !repository ||
    repository.isArchived ||
    !['ADMIN', 'WRITE', 'MAINTAIN'].includes(repository.viewerPermission)
  )
    throw Error(t(denied))
  if (!repository.defaultBranchRef)
    throw Error(t('El repositorio necesita un primer commit.'))
  return repository
}

function base64(bytes) {
  let data = ''
  for (let i = 0; i < bytes.length; i += 32768)
    data += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return btoa(data)
}

const checkQuery = `query CheckBranch($id:ID!,$ref:String!,$expression:String!,$base:String!){
  node(id:$id){... on Repository{
    nameWithOwner isPrivate ref(qualifiedName:$ref){target{oid}}
    object(expression:$expression){oid} base:object(expression:$base){oid}
  }}
}`
const mutation = `mutation SaveProject($input:CreateCommitOnBranchInput!){
  createCommitOnBranch(input:$input){commit{oid}}
}`

export function safePath(path) {
  if (
    !path ||
    path.includes('\\') ||
    path.split('/').some((s) => !s || s === '.' || s === '..') ||
    /[\x00-\x1f\x7f:]/.test(path) ||
    path.split('/').some((s) => /^\.git(?:hub)?$/i.test(s) || s.trim() !== s)
  )
    throw Error(t('Ruta de GitHub no válida.'))
  return path
}

export async function saveProject({
  token,
  signal,
  repo,
  branch,
  folder,
  message,
  files,
  previous,
}) {
  safePath(folder)
  const ref = 'refs/heads/' + branch
  const { node } = await api(token, signal, '/graphql', {
    query: checkQuery,
    variables: {
      id: repo.id,
      ref,
      expression: ref + ':' + folder,
      base: (previous?.oid ?? ref) + ':' + folder,
    },
  })
  const head = node?.ref?.target?.oid
  if (
    !head ||
    node.nameWithOwner !== repo.nameWithOwner ||
    node.isPrivate !== repo.isPrivate
  )
    throw Error(t('Vuelve a cargar las ramas y comprueba el destino.'))
  const expected =
    previous?.oid ?? repo.refs.nodes.find((r) => r.name === branch)?.target.oid
  if (
    expected &&
    expected !== head &&
    !(previous && node.base?.oid && node.base.oid === node.object?.oid)
  )
    throw Error(t(conflict))
  if (previous && !node.object) throw Error(t(conflict))
  if (!previous && node.object)
    throw Error(t('La carpeta ya existe. Elige una carpeta nueva.'))
  const hashes = new Map(previous?.hashes)
  const additions = []
  let size = 0
  for (const [path, bytes] of files) {
    signal.throwIfAborted()
    safePath(path)
    const hash = await hashBytes(bytes)
    if (hashes.get(path) === hash) continue
    hashes.set(path, hash)
    size += bytes.length
    if (size > 50 * 1024 * 1024)
      throw Error(t('Los cambios superan 50 MiB. Exporta un ZIP.'))
    additions.push({ path: folder + '/' + path, contents: base64(bytes) })
  }
  if (!additions.length) return null
  const input = {
    branch: { repositoryNameWithOwner: repo.nameWithOwner, branchName: branch },
    expectedHeadOid: head,
    message: { headline: message || t('Actualizar proyecto Auto Typst') },
    fileChanges: { additions },
  }
  const result = await api(token, signal, '/graphql', {
    query: mutation,
    variables: { input },
  })
  const oid = result?.createCommitOnBranch?.commit?.oid
  if (!oid) throw Error(t(network))
  return { oid, hashes: [...hashes] }
}

// A deletion is scoped to the exact snapshot opened in the gallery.
// GitHub rejects the commit if the branch has advanced in the meantime.
export async function deleteTemplate(token, signal, repo, link) {
  const { folder, branch, tracking } = link
  safePath(folder)
  if (
    !/^(es|en|va)\/[^/]+$/.test(folder) ||
    !tracking.hashes.some(([path]) => path === 'main.typ')
  )
    throw Error(t('Ruta de GitHub no válida.'))
  const deletions = tracking.hashes.map(([path]) => ({
    path: folder + '/' + safePath(path),
  }))
  const input = {
    branch: { repositoryNameWithOwner: repo.nameWithOwner, branchName: branch },
    expectedHeadOid: tracking.oid,
    message: { headline: 'Auto Typst · − ' + folder },
    fileChanges: { deletions },
  }
  const result = await api(token, signal, '/graphql', {
    query: mutation,
    variables: { input },
  })
  if (!result?.createCommitOnBranch?.commit?.oid) throw Error(t(network))
}

export async function hashBytes(bytes) {
  return base64(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
}

// Resolve a branch once. The tree and all blobs are then immutable snapshots.
export async function browse(token, signal, repo, branch) {
  safePath(branch)
  const endpoint = '/repos/' + repo.nameWithOwner + '/git/'
  const ref = await api(
    token,
    signal,
    endpoint +
      'ref/heads/' +
      branch.split('/').map(encodeURIComponent).join('/'),
  )
  const oid = ref.object?.sha
  if (!/^[a-f0-9]{40}$/.test(oid)) throw Error(t(network))
  const { truncated, tree } = await api(
    token,
    signal,
    endpoint + 'trees/' + oid + '?recursive=1',
  )
  if (truncated || !Array.isArray(tree))
    throw Error(t('GitHub devolvió una lista incompleta.'))
  const folders = tree
    .filter((item) => item.type === 'blob' && item.path.endsWith('/main.typ'))
    .map((item) => item.path.slice(0, -9))
  return folders.sort().map((folder) => ({
    folder,
    async download(downloadSignal) {
      safePath(folder)
      if (folders.some((other) => other.startsWith(folder + '/')))
        throw Error(
          t('La carpeta contiene otros proyectos. Elige una subcarpeta.'),
        )
      const items = tree.filter(
        (item) => item.type !== 'tree' && item.path.startsWith(folder + '/'),
      )
      let total = 0
      for (const item of items) {
        safePath(item.path)
        if (
          item.type !== 'blob' ||
          !['100644', '100755'].includes(item.mode) ||
          !Number.isSafeInteger(item.size) ||
          item.size < 0 ||
          !/^[a-f0-9]{40}$/.test(item.sha)
        )
          throw Error(t('Ruta de GitHub no válida.'))
        total += item.size
      }
      if (total > 50 * 1024 * 1024) throw Error(t('El proyecto supera 50 MiB.'))
      const files = new Map(),
        hashes = []
      for (const item of items) {
        downloadSignal.throwIfAborted()
        let data
        if (token) {
          const blob = await api(
            token,
            downloadSignal,
            endpoint + 'blobs/' + item.sha,
          )
          if (blob.encoding !== 'base64' || typeof blob.content !== 'string')
            throw Error(t(network))
          data = Uint8Array.from(atob(blob.content), (c) => c.charCodeAt(0))
        } else {
          // Read immutable public content without spending one REST call per file.
          const url =
            'https://raw.githubusercontent.com/' +
            repo.nameWithOwner +
            '/' +
            oid +
            '/' +
            item.path.split('/').map(encodeURIComponent).join('/')
          const response = await fetch(url, {
            signal: downloadSignal,
            credentials: 'omit',
            redirect: 'error',
            referrerPolicy: 'no-referrer',
          })
          if (!response.ok) throw Error(t(network))
          data = new Uint8Array(await response.arrayBuffer())
        }
        if (data.length !== item.size) throw Error(t(network))
        const path = item.path.slice(folder.length + 1)
        files.set(path, data)
        hashes.push([path, await hashBytes(data)])
      }
      return { files, tracking: { oid, hashes } }
    },
  }))
}
