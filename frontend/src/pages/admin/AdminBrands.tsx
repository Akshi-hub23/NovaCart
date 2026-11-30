import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Pencil, Plus, Tag, Trash2 } from "lucide-react";
import type { Product } from "../../types/product";
import { getProducts, updateProduct } from "../../services/productService";
import LoadingMessage from "../../components/LoadingMessage";
import ErrorMessage from "../../components/ErrorMessage";
import Button from "../../components/Button";
import Input from "../../components/Input";
import { getErrorMessage } from "../../utils/errorMessage";

function AdminBrands() {
  const [products, setProducts] = useState<Product[]>([]);
  const [brandName, setBrandName] = useState("");
  const [productId, setProductId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadProducts() {
    try {
      setError("");
      setProducts(await getProducts());
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Could not load brands."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadProducts(); }, []);

  const brands = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((product) => {
      const brand = product.brand?.trim();
      if (brand) counts.set(brand, (counts.get(brand) || 0) + 1);
    });
    return [...counts.entries()].sort(([first], [second]) => first.localeCompare(second));
  }, [products]);

  async function saveProductBrands(targets: Product[], brand: string) {
    await Promise.all(targets.map((product) => updateProduct(product.id, {
      name: product.name,
      brand,
      attributes: product.attributes || {},
      description: product.description,
      price: product.price,
      stockQuantity: product.stockQuantity,
      imageUrl: product.imageUrl,
      categoryId: product.categoryId,
      isActive: product.isActive !== false,
    })));
    await loadProducts();
  }

  async function handleAddBrand(event: FormEvent) {
    event.preventDefault();
    const name = brandName.trim();
    const selectedProduct = products.find((product) => product.id === Number(productId));
    if (!name || !selectedProduct) return;
    if (brands.some(([brand]) => brand.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setError("This brand already exists. Select it from the list to rename or assign products.");
      return;
    }
    try {
      setSaving(true);
      setError("");
      setNotice("");
      await saveProductBrands([selectedProduct], name);
      setBrandName("");
      setProductId("");
      setNotice(`${name} added and assigned to ${selectedProduct.name}.`);
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Could not add brand."));
    } finally {
      setSaving(false);
    }
  }

  async function handleRename(oldName: string, nextName: string) {
    const name = nextName.trim();
    if (!name || name === oldName) return;
    if (brands.some(([brand]) => brand.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setError("A brand with this name already exists.");
      return;
    }
    try {
      setSaving(true);
      setError("");
      await saveProductBrands(products.filter((product) => product.brand?.trim() === oldName), name);
      setNotice(`${oldName} renamed to ${name}.`);
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Could not rename brand."));
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(brand: string) {
    if (!window.confirm(`Remove ${brand} from all products?`)) return;
    try {
      setSaving(true);
      setError("");
      await saveProductBrands(products.filter((product) => product.brand?.trim() === brand), "");
      setNotice(`${brand} was removed from its products.`);
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Could not remove brand."));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <main><LoadingMessage /></main>;

  return <main className="admin-page admin-brands-page">
    <Link to="/admin" className="btn btn-secondary admin-back-link"><ArrowLeft size={16} /><span>Back to Admin Dashboard</span></Link>
    <header className="admin-page-heading"><div><h1>Brand Management</h1><p>Manage the brand names assigned to catalog products.</p></div></header>
    {error && <ErrorMessage message={error} />}
    {notice && <p className="admin-feedback" role="status">{notice}</p>}

    <form className="admin-brand-create" onSubmit={handleAddBrand}>
      <div className="admin-brand-create-heading"><span className="admin-form-eyebrow">Add a brand</span><p>Assign a product to create a brand in the catalog.</p></div>
      <div className="admin-brand-create-fields"><div className="form-group"><label htmlFor="brand-name">Brand name</label><Input id="brand-name" value={brandName} onChange={(event) => setBrandName(event.target.value)} placeholder="e.g. NovaTech" required /></div>
        <div className="form-group"><label htmlFor="brand-product">Assign to product</label><select id="brand-product" className="select-control" value={productId} onChange={(event) => setProductId(event.target.value)} required><option value="">Choose a product</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name}{product.brand ? ` — currently ${product.brand}` : " — no brand"}</option>)}</select></div>
        <Button type="submit" variant="primary" disabled={saving}><Plus size={16} />Add Brand</Button>
      </div>
    </form>

    <div className="admin-brand-list-heading"><h2>Catalog brands</h2><span>{brands.length} brands</span></div>
    {brands.length === 0 ? <p className="admin-search-empty">No product brands yet. Add a brand above and assign it to a product.</p> : <section className="admin-brand-grid" aria-label="Catalog brands">{brands.map(([brand, count]) => <BrandCard key={brand} brand={brand} count={count} disabled={saving} onRename={handleRename} onRemove={handleRemove} />)}</section>}
    <p className="admin-brand-note"><Tag size={15} /> Brands are stored on products. Renaming updates every product with that brand; removing a brand clears it from those products.</p>
  </main>;
}

function BrandCard({ brand, count, disabled, onRename, onRemove }: { brand: string; count: number; disabled: boolean; onRename: (oldName: string, newName: string) => Promise<void>; onRemove: (brand: string) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(brand);
  return <article className="admin-brand-card"><div className="admin-brand-card-icon"><Tag size={18} /></div><div className="admin-brand-card-info"><span className="admin-form-eyebrow">Brand</span>{editing ? <form className="admin-brand-rename" onSubmit={async (event) => { event.preventDefault(); await onRename(brand, draft); setEditing(false); }}><Input aria-label={`Rename ${brand}`} value={draft} onChange={(event) => setDraft(event.target.value)} required /><Button type="submit" variant="primary" disabled={disabled}>Save</Button><Button type="button" variant="secondary" onClick={() => { setDraft(brand); setEditing(false); }}>Cancel</Button></form> : <><h3>{brand}</h3><p>{count} {count === 1 ? "product" : "products"}</p></>}</div>{!editing && <div className="admin-brand-actions"><Button variant="secondary" disabled={disabled} onClick={() => setEditing(true)} aria-label={`Rename ${brand}`}><Pencil size={14} /><span>Rename</span></Button><Button variant="danger" disabled={disabled} onClick={() => void onRemove(brand)} aria-label={`Remove ${brand}`}><Trash2 size={14} /><span>Remove</span></Button></div>}</article>;
}

export default AdminBrands;
