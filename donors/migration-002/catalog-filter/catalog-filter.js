// Yayın kapısı: yayınlanmamış veya doğrulanmamış içeriğin kataloglara ve
// public alana düşmesini engeller. Varsayılan geriye dönük uyumlu: meta
// bildirmediği sürece içerik yayına hazırdır.

const UNPUBLISHED_STATUS = new Set(['draft', 'taslak', 'wip', 'review', 'hold', 'gözden geçirme']);

export function isPublished(meta) {
  if (!meta) return { published: true, reason: null };

  const published = String(meta.published ?? '').trim().toLowerCase();
  if (published === 'false' || published === 'no' || published === '0') {
    return { published: false, reason: 'frontmatter: published=false' };
  }

  const status = String(meta.status ?? '').trim().toLowerCase();
  if (status && UNPUBLISHED_STATUS.has(status)) {
    return { published: false, reason: `frontmatter: status=${status}` };
  }

  return { published: true, reason: null };
}

export function filterPublished(records, getMeta) {
  return (records || []).filter((record) => isPublished(getMeta ? getMeta(record) : record).published);
}
