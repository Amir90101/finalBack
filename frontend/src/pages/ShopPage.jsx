import { useEffect, useState, useCallback } from 'react'
import { getProducts } from '../api/products'

const PAGE_SIZE = 12

export default function ShopPage() {
  const [products, setProducts] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await getProducts({ search: search || undefined, page, pageSize: PAGE_SIZE })
      setProducts(data.data ?? [])
      setPagination(data.pagination ?? { page: 1, totalPages: 1, total: 0 })
    } catch {
      setProducts([])
    } finally {
      setLoading(false)
    }
  }, [search, page])

  useEffect(() => { load() }, [load])

  const handleSearch = (e) => {
    e.preventDefault()
    setSearch(searchInput)
    setPage(1)
  }

  return (
    <div>
      <div className="page-header">
        <h2>Shop <span className="badge badge-gray">{pagination.total}</span></h2>
      </div>

      {/* Search bar */}
      <form onSubmit={handleSearch} style={{ marginBottom: 24, display: 'flex', gap: 8 }}>
        <input
          className="search-input"
          placeholder="Search products…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          style={{ flex: 1, maxWidth: 400 }}
        />
        <button type="submit" className="btn btn-primary">Search</button>
        {search && (
          <button type="button" className="btn btn-outline" onClick={() => { setSearch(''); setSearchInput(''); setPage(1) }}>
            Clear
          </button>
        )}
      </form>

      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 20 }}>
          {Array(PAGE_SIZE).fill(0).map((_, i) => (
            <div key={i} style={{ borderRadius: 12, border: '1px solid var(--border)', overflow: 'hidden', background: '#fff' }}>
              <div className="skeleton" style={{ height: 160 }} />
              <div style={{ padding: 14 }}>
                <div className="skeleton" style={{ height: 16, marginBottom: 8, width: '60%' }} />
                <div className="skeleton" style={{ height: 20, marginBottom: 8 }} />
                <div className="skeleton" style={{ height: 16, width: '40%' }} />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🛒</div>
          <h3>No products found</h3>
          <p>Try a different search term.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 20 }}>
          {products.map((p) => (
            <div
              key={p.id}
              style={{
                borderRadius: 12,
                border: '1px solid var(--border)',
                overflow: 'hidden',
                background: '#fff',
                boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
                display: 'flex',
                flexDirection: 'column',
                transition: 'box-shadow 0.15s',
              }}
              onMouseEnter={(e) => e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.12)'}
              onMouseLeave={(e) => e.currentTarget.style.boxShadow = '0 1px 4px rgba(0,0,0,0.06)'}
            >
              {/* Product image */}
              {p.imageUrl ? (
                <img
                  src={p.imageUrl}
                  alt={p.name}
                  style={{ width: '100%', height: 160, objectFit: 'cover', display: 'block' }}
                />
              ) : (
                <div
                  style={{
                    width: '100%',
                    height: 160,
                    background: '#f5f5f5',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 56,
                  }}
                >
                  📦
                </div>
              )}

              {/* Card body */}
              <div style={{ padding: '14px 16px', flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {p.category?.name && (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color: 'var(--primary, #4f46e5)',
                      background: 'rgba(79,70,229,0.08)',
                      borderRadius: 4,
                      padding: '2px 7px',
                      alignSelf: 'flex-start',
                    }}
                  >
                    {p.category.name}
                  </span>
                )}
                <div style={{ fontWeight: 600, fontSize: 15, lineHeight: 1.3 }}>{p.name}</div>
                <div style={{ fontWeight: 700, fontSize: 18, color: 'var(--primary, #4f46e5)', marginTop: 'auto' }}>
                  ${p.sellingPrice?.toFixed(2)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="pagination" style={{ marginTop: 32 }}>
          <span className="pagination-info">
            Page {page} of {pagination.totalPages} ({pagination.total} products)
          </span>
          <button className="page-btn" onClick={() => setPage((p) => p - 1)} disabled={page === 1}>‹</button>
          {Array.from({ length: Math.min(pagination.totalPages, 5) }, (_, i) => {
            const p = i + 1
            return (
              <button
                key={p}
                className={`page-btn${page === p ? ' active' : ''}`}
                onClick={() => setPage(p)}
              >
                {p}
              </button>
            )
          })}
          {pagination.totalPages > 5 && page > 5 && <span style={{ padding: '0 4px' }}>…</span>}
          <button className="page-btn" onClick={() => setPage((p) => p + 1)} disabled={page >= pagination.totalPages}>›</button>
        </div>
      )}
    </div>
  )
}
