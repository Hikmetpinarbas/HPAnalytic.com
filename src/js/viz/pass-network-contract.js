/** Evidence contract for a football event relationship visualization.
 * "next event within 5 s" is not a verified pass receiver.
 */
const LEGACY_METHODS = new Set(['inferRecipientsFromNextPass']);
const verifiedEdge = (e) =>
  e?.evidence_class === 'VERIFIED' &&
  Array.isArray(e.source_event_ids) && e.source_event_ids.length > 0 &&
  e.source_event_ids.every(s => typeof s === 'string' && s.length > 0);

export function validatePassNetwork(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Network data must be an object');
  if (!data.nodes || typeof data.nodes !== 'object' || Array.isArray(data.nodes)) throw new Error('Invalid nodes');
  if (!Array.isArray(data.edges)) throw new Error('Invalid edges');
  for (const [key, n] of Object.entries(data.nodes)) {
    if (!key || !n || typeof n.name !== 'string' || !n.name.trim() || typeof n.team !== 'string') throw new Error('Invalid node identity');
    if (![n.x,n.y,n.passes].every(v => Number.isFinite(v)) || n.x < 0 || n.x > 105 || n.y < 0 || n.y > 68 || n.passes < 0) {
      throw new Error('Invalid node coordinate or passes: ' + key);
    }
  }
  for (const e of data.edges) {
    if (!e || typeof e.from !== 'string' || typeof e.to !== 'string' ||
        !(e.from in data.nodes) || !(e.to in data.nodes) ||
        !Number.isFinite(e.weight) || e.weight <= 0) {
      throw new Error('Invalid edge endpoints or weight');
    }
  }
  return data;
}
export function classifyPassNetwork(data) {
  const method = data?.meta?.method;
  const validated = method === 'verified_receivers' &&
    data?.meta?.receiver_validation === 'VERIFIED' &&
    Array.isArray(data?.edges) && data.edges.length > 0 &&
    data.edges.every(verifiedEdge);
  if (validated) return {
    kind:'VERIFIED_PASS_NETWORK',animatedPassesAllowed:true,coverageIsReceiverAccuracy:true,
    disclosure:'Kaynak olay kimlikleriyle doğrulanmış pas bağlantıları.'
  };
  if (LEGACY_METHODS.has(method)) return {
    kind:'INFERRED_EVENT_ADJACENCY',animatedPassesAllowed:false,coverageIsReceiverAccuracy:false,
    disclosure:'Tahmini olay ardıllığı: 5 saniye içinde gözlenen sonraki oyuncu eylemi; gerçek pas alıcısı doğrulanmamıştır. % kapsama gerçek pas doğruluğu değildir.'
  };
  return {
    kind:'UNAVAILABLE',animatedPassesAllowed:false,coverageIsReceiverAccuracy:false,
    disclosure:'İlişki verisinin yöntemi veya kaynak doğrulaması bilinmiyor. Bağlantılar gösterilmiyor.'
  };
}
export function sanitizePassNetwork(data) {
  validatePassNetwork(data);
  const info = classifyPassNetwork(data);
  return {
    ...data,
    edges: info.kind === 'UNAVAILABLE' ? [] : data.edges,
    _presentation_evidence: info
  };
}

