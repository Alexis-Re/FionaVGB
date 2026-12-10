<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Archive,
  ArrowRight,
  Boxes,
  Check,
  ChevronRight,
  CircleAlert,
  ClipboardCheck,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Truck,
  Users,
  X,
} from '@lucide/vue'
import {
  api,
  ApiError,
  formatMoney,
  type AuthUser,
  type BusinessProfile,
  type Category,
  type ManagedUser,
  type NewProduct,
  type NewSupplier,
  type NewUser,
  type Product,
  type Supplier,
  type UpdateBusinessProfile,
  type UserRole,
} from './services/api'

type Section = 'home' | 'products' | 'suppliers' | 'stock' | 'orders' | 'business' | 'users'

const sections: { id: Section; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'home', label: 'Inicio', icon: LayoutDashboard },
  { id: 'products', label: 'Productos', icon: Package },
  { id: 'suppliers', label: 'Proveedores', icon: Truck },
  { id: 'stock', label: 'Stock', icon: Boxes },
  { id: 'orders', label: 'Pedidos', icon: ShoppingCart },
  { id: 'users', label: 'Usuarios', icon: Users },
]

const section = ref<Section>('home')
const currentUser = ref<AuthUser | null>(null)
const visibleSections = computed(() => sections.filter((item) =>
  item.id !== 'users' || currentUser.value?.role === 'OWNER',
))
const authReady = ref(false)
const authLoading = ref(false)
const authError = ref('')
const loginForm = ref({ email: '', password: '' })
const passwordModalOpen = ref(false)
const passwordSaving = ref(false)
const passwordError = ref('')
const passwordForm = ref({ current: '', next: '', confirm: '' })
const businessProfile = ref<BusinessProfile>({
  id: 'default',
  name: 'Mi comercio',
  address: null,
  city: null,
  province: null,
  postalCode: null,
  phone: null,
})
const businessForm = ref<UpdateBusinessProfile>({
  name: '',
  address: '',
  city: '',
  province: '',
  postalCode: '',
  phone: '',
})
const categories = ref<Category[]>([
  { id: 'fiambreria', name: 'Fiambrería', slug: 'fiambreria' },
  { id: 'despensa', name: 'Despensa', slug: 'despensa' },
  { id: 'limpieza', name: 'Limpieza', slug: 'limpieza' },
  { id: 'cigarrillos', name: 'Cigarrillos', slug: 'cigarrillos' },
  { id: 'hielo', name: 'Hielo', slug: 'hielo' },
  { id: 'carbon', name: 'Carbón', slug: 'carbon' },
  { id: 'higiene-personal', name: 'Higiene personal', slug: 'higiene-personal' },
  { id: 'bebidas', name: 'Bebidas', slug: 'bebidas' },
])
const products = ref<Product[]>([])
const suppliers = ref<Supplier[]>([])
const managedUsers = ref<ManagedUser[]>([])
const selectedCategory = ref('')
const search = ref('')
const supplierSearch = ref('')
const loading = ref(true)
const saving = ref(false)
const businessSaving = ref(false)
const modalOpen = ref(false)
const editingProduct = ref<Product | null>(null)
const supplierModalOpen = ref(false)
const supplierSaving = ref(false)
const editingSupplier = ref<Supplier | null>(null)
const errorMessage = ref('')
const successMessage = ref('')
const formError = ref('')
const supplierFormError = ref('')
const businessFormError = ref('')
const usersLoading = ref(false)
const usersSaving = ref(false)
const usersError = ref('')
const userForm = ref<NewUser & { confirmPassword: string }>({
  email: '',
  displayName: '',
  password: '',
  confirmPassword: '',
  role: 'STAFF',
})

const form = ref({
  name: '',
  categoryId: '',
  internalCode: '',
  barcode: '',
  unit: 'unidad',
  salePrice: '',
  idealStock: '',
})

const supplierForm = ref({
  name: '',
  contactName: '',
  phone: '',
  email: '',
  notes: '',
})

const filteredProducts = computed(() => {
  const needle = search.value.trim().toLocaleLowerCase('es-AR')
  return products.value.filter((product) => {
    const matchesCategory = !selectedCategory.value || product.category.id === selectedCategory.value
    const matchesSearch = !needle || [
      product.name,
      product.internalCode || '',
      product.barcode || '',
      product.category.name,
    ].some((value) => value.toLocaleLowerCase('es-AR').includes(needle))
    return matchesCategory && matchesSearch
  })
})

const categoryCounts = computed(() => {
  const counts = new Map<string, number>()
  for (const product of products.value) {
    counts.set(product.category.id, (counts.get(product.category.id) || 0) + 1)
  }
  return counts
})

const filteredSuppliers = computed(() => {
  const needle = supplierSearch.value.trim().toLocaleLowerCase('es-AR')
  if (!needle) return suppliers.value
  return suppliers.value.filter((supplier) => [
    supplier.name,
    supplier.contactName || '',
    supplier.phone || '',
    supplier.email || '',
  ].some((value) => value.toLocaleLowerCase('es-AR').includes(needle)))
})

const currentDate = new Intl.DateTimeFormat('es-AR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
}).format(new Date())

const businessLocality = computed(() => [
  businessProfile.value.city,
  businessProfile.value.province,
].filter(Boolean).join(', '))

const businessAddressLines = computed(() => [
  businessProfile.value.address,
  businessLocality.value,
].filter(Boolean).join('\n'))

const businessFullAddress = computed(() => [
  businessProfile.value.address,
  [businessProfile.value.city, businessProfile.value.province, businessProfile.value.postalCode]
    .filter(Boolean)
    .join(', '),
].filter(Boolean).join(' · '))

const businessInitials = computed(() => {
  const words = businessProfile.value.name.trim().split(/\s+/).filter(Boolean)
  return words.slice(0, 2).map((word) => word.slice(0, 1)).join('').toLocaleUpperCase('es-AR') || 'CO'
})

const businessInitial = computed(() => businessInitials.value.slice(0, 1))

const businessHeroKicker = computed(() => [
  businessProfile.value.name,
  businessLocality.value,
].filter(Boolean).join(' · ').toLocaleUpperCase('es-AR'))

async function loadData() {
  loading.value = true
  errorMessage.value = ''
  try {
    const [profileData, categoryData, productData, supplierData] = await Promise.all([
      api.getBusinessProfile(),
      api.getCategories(),
      api.getProducts(),
      api.getSuppliers(),
    ])
    businessProfile.value = profileData
    businessForm.value = {
      name: profileData.name,
      address: profileData.address || '',
      city: profileData.city || '',
      province: profileData.province || '',
      postalCode: profileData.postalCode || '',
      phone: profileData.phone || '',
    }
    categories.value = categoryData
    products.value = productData
    suppliers.value = supplierData
  } catch (error) {
    errorMessage.value = error instanceof Error
      ? error.message
      : 'No se pudo conectar con el sistema.'
  } finally {
    loading.value = false
  }
}

function clearAuthenticatedData() {
  currentUser.value = null
  products.value = []
  suppliers.value = []
  managedUsers.value = []
  section.value = 'home'
}

function handleUnauthorized() {
  clearAuthenticatedData()
  authReady.value = true
}

async function initializeAuth() {
  try {
    currentUser.value = await api.getCurrentUser()
    await loadData()
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      currentUser.value = null
    } else {
      authError.value = 'No se pudo conectar con el servidor. Revisá la conexión e intentá iniciar sesión.'
    }
  } finally {
    authReady.value = true
  }
}

async function signIn() {
  authLoading.value = true
  authError.value = ''
  try {
    currentUser.value = await api.login(loginForm.value.email.trim(), loginForm.value.password)
    loginForm.value.password = ''
    await loadData()
  } catch (error) {
    authError.value = error instanceof Error ? error.message : 'No se pudo iniciar sesión.'
  } finally {
    authLoading.value = false
  }
}

async function signOut() {
  try {
    await api.logout()
    clearAuthenticatedData()
    loginForm.value.password = ''
    authError.value = ''
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'No se pudo cerrar la sesión.'
  }
}

function openPasswordChange() {
  passwordError.value = ''
  passwordForm.value = { current: '', next: '', confirm: '' }
  passwordModalOpen.value = true
}

async function changePassword() {
  passwordError.value = ''
  if (passwordForm.value.next !== passwordForm.value.confirm) {
    passwordError.value = 'La nueva contraseña y su confirmación no coinciden.'
    return
  }

  passwordSaving.value = true
  try {
    await api.changePassword(passwordForm.value.current, passwordForm.value.next)
    passwordModalOpen.value = false
    clearAuthenticatedData()
    authError.value = 'La contraseña cambió. Iniciá sesión con tu nueva contraseña.'
  } catch (error) {
    passwordError.value = error instanceof Error ? error.message : 'No se pudo cambiar la contraseña.'
  } finally {
    passwordSaving.value = false
  }
}

async function loadUsers() {
  if (currentUser.value?.role !== 'OWNER') return
  usersLoading.value = true
  usersError.value = ''
  try {
    managedUsers.value = await api.getUsers()
  } catch (error) {
    usersError.value = error instanceof Error ? error.message : 'No se pudieron cargar las cuentas.'
  } finally {
    usersLoading.value = false
  }
}

async function createUser() {
  usersError.value = ''
  if (userForm.value.password !== userForm.value.confirmPassword) {
    usersError.value = 'La contraseña y su confirmación no coinciden.'
    return
  }

  usersSaving.value = true
  try {
    const saved = await api.createUser({
      email: userForm.value.email.trim(),
      displayName: userForm.value.displayName.trim(),
      password: userForm.value.password,
      role: userForm.value.role,
    })
    managedUsers.value = [...managedUsers.value, saved]
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'es-AR'))
    userForm.value = {
      email: '',
      displayName: '',
      password: '',
      confirmPassword: '',
      role: 'STAFF',
    }
    successMessage.value = `La cuenta de ${saved.displayName} quedó creada.`
  } catch (error) {
    usersError.value = error instanceof Error ? error.message : 'No se pudo crear la cuenta.'
  } finally {
    usersSaving.value = false
  }
}

async function updateManagedUser(user: ManagedUser, changes: { role?: UserRole; isActive?: boolean }) {
  usersError.value = ''
  try {
    const updated = await api.updateUser(user.id, changes)
    managedUsers.value = managedUsers.value.map((item) => item.id === updated.id ? updated : item)
  } catch (error) {
    usersError.value = error instanceof Error ? error.message : 'No se pudo actualizar la cuenta.'
    await loadUsers()
  }
}

function changeUserRole(user: ManagedUser, event: Event) {
  const select = event.target as HTMLSelectElement
  const role = select.value as UserRole
  void updateManagedUser(user, { role })
}

watch(section, (nextSection) => {
  successMessage.value = ''
  if (nextSection === 'users') void loadUsers()
})

onMounted(() => {
  window.addEventListener('fiona:unauthorized', handleUnauthorized)
  void initializeAuth()
})

onBeforeUnmount(() => {
  window.removeEventListener('fiona:unauthorized', handleUnauthorized)
})

function openBusinessSettings() {
  businessFormError.value = ''
  businessForm.value = {
    name: businessProfile.value.name,
    address: businessProfile.value.address || '',
    city: businessProfile.value.city || '',
    province: businessProfile.value.province || '',
    postalCode: businessProfile.value.postalCode || '',
    phone: businessProfile.value.phone || '',
  }
  section.value = 'business'
}

async function saveBusinessProfile() {
  businessFormError.value = ''
  if (!businessForm.value.name.trim()) {
    businessFormError.value = 'Ingresá el nombre del comercio.'
    return
  }

  businessSaving.value = true
  try {
    const updatedProfile = await api.updateBusinessProfile({
      ...businessForm.value,
      name: businessForm.value.name.trim(),
    })
    businessProfile.value = updatedProfile
    businessForm.value = {
      name: updatedProfile.name,
      address: updatedProfile.address || '',
      city: updatedProfile.city || '',
      province: updatedProfile.province || '',
      postalCode: updatedProfile.postalCode || '',
      phone: updatedProfile.phone || '',
    }
    successMessage.value = 'Los datos del comercio se actualizaron.'
  } catch (error) {
    businessFormError.value = error instanceof Error
      ? error.message
      : 'No se pudieron guardar los datos del comercio.'
  } finally {
    businessSaving.value = false
  }
}

function openNewProduct() {
  editingProduct.value = null
  formError.value = ''
  successMessage.value = ''
  form.value = {
    name: '',
    categoryId: categories.value[0]?.id || '',
    internalCode: '',
    barcode: '',
    unit: 'unidad',
    salePrice: '',
    idealStock: '',
  }
  modalOpen.value = true
}

function openEditProduct(product: Product) {
  editingProduct.value = product
  formError.value = ''
  successMessage.value = ''
  form.value = {
    name: product.name,
    categoryId: product.category.id,
    internalCode: product.internalCode || '',
    barcode: product.barcode || '',
    unit: product.unit,
    salePrice: product.salePrice === null ? '' : String(product.salePrice),
    idealStock: product.idealStock === null ? '' : String(product.idealStock),
  }
  modalOpen.value = true
}

async function saveProduct() {
  formError.value = ''
  if (!form.value.name.trim() || !form.value.categoryId) {
    formError.value = 'Completá el nombre y el rubro del producto.'
    return
  }

  const payload: NewProduct = {
    name: form.value.name.trim(),
    categoryId: form.value.categoryId,
    unit: form.value.unit.trim() || 'unidad',
  }
  if (form.value.internalCode.trim()) payload.internalCode = form.value.internalCode.trim()
  if (form.value.barcode.trim()) payload.barcode = form.value.barcode.trim()
  if (form.value.salePrice !== '') payload.salePrice = Number(form.value.salePrice)
  if (form.value.idealStock !== '') payload.idealStock = Number(form.value.idealStock)

  saving.value = true
  try {
    const saved = editingProduct.value
      ? await api.updateProduct(editingProduct.value.id, payload)
      : await api.createProduct(payload)
    if (editingProduct.value) {
      products.value = products.value.map((product) => product.id === saved.id ? saved : product)
    } else {
      products.value = [saved, ...products.value]
    }
    modalOpen.value = false
    successMessage.value = editingProduct.value
      ? `${saved.name} se actualizó.`
      : `${saved.name} se agregó al catálogo.`
    section.value = 'products'
  } catch (error) {
    formError.value = error instanceof Error ? error.message : 'No se pudo guardar el producto.'
  } finally {
    saving.value = false
  }
}

async function archiveProduct(product: Product) {
  const confirmed = window.confirm(`¿Querés archivar “${product.name}”?`)
  if (!confirmed) return

  try {
    await api.archiveProduct(product.id)
    products.value = products.value.filter((item) => item.id !== product.id)
    successMessage.value = `${product.name} se archivó.`
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'No se pudo archivar el producto.'
  }
}

function openNewSupplier() {
  editingSupplier.value = null
  supplierFormError.value = ''
  successMessage.value = ''
  supplierForm.value = { name: '', contactName: '', phone: '', email: '', notes: '' }
  supplierModalOpen.value = true
}

function openEditSupplier(supplier: Supplier) {
  editingSupplier.value = supplier
  supplierFormError.value = ''
  successMessage.value = ''
  supplierForm.value = {
    name: supplier.name,
    contactName: supplier.contactName || '',
    phone: supplier.phone || '',
    email: supplier.email || '',
    notes: supplier.notes || '',
  }
  supplierModalOpen.value = true
}

async function saveSupplier() {
  supplierFormError.value = ''
  if (!supplierForm.value.name.trim()) {
    supplierFormError.value = 'Ingresá el nombre del proveedor.'
    return
  }

  const payload: NewSupplier = { name: supplierForm.value.name.trim() }
  if (supplierForm.value.contactName.trim()) payload.contactName = supplierForm.value.contactName.trim()
  if (supplierForm.value.phone.trim()) payload.phone = supplierForm.value.phone.trim()
  if (supplierForm.value.email.trim()) payload.email = supplierForm.value.email.trim()
  if (supplierForm.value.notes.trim()) payload.notes = supplierForm.value.notes.trim()

  supplierSaving.value = true
  try {
    const saved = editingSupplier.value
      ? await api.updateSupplier(editingSupplier.value.id, payload)
      : await api.createSupplier(payload)
    if (editingSupplier.value) {
      suppliers.value = suppliers.value.map((supplier) => supplier.id === saved.id ? saved : supplier)
    } else {
      suppliers.value = [...suppliers.value, saved].sort((a, b) => a.name.localeCompare(b.name, 'es-AR'))
    }
    supplierModalOpen.value = false
    successMessage.value = editingSupplier.value
      ? `${saved.name} se actualizó.`
      : `${saved.name} se agregó a proveedores.`
    section.value = 'suppliers'
  } catch (error) {
    supplierFormError.value = error instanceof Error ? error.message : 'No se pudo guardar el proveedor.'
  } finally {
    supplierSaving.value = false
  }
}

async function archiveSupplier(supplier: Supplier) {
  const confirmed = window.confirm(`¿Querés archivar a “${supplier.name}”?`)
  if (!confirmed) return

  try {
    await api.archiveSupplier(supplier.id)
    suppliers.value = suppliers.value.filter((item) => item.id !== supplier.id)
    successMessage.value = `${supplier.name} se archivó.`
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'No se pudo archivar el proveedor.'
  }
}

function selectCategory(categoryId: string) {
  selectedCategory.value = categoryId
  section.value = 'products'
}
</script>

<template>
  <main v-if="!authReady" class="auth-page" aria-live="polite">
    <div class="auth-card auth-loading">
      <span class="auth-mark">F</span>
      <p class="eyebrow">DESPENSA FIONA</p>
      <h1>Comprobando tu sesión</h1>
      <span class="spinner auth-spinner" aria-label="Cargando"></span>
    </div>
  </main>

  <section v-else-if="!currentUser" class="auth-page">
    <div class="auth-card">
      <span class="auth-mark">F</span>
      <p class="eyebrow">DESPENSA FIONA</p>
      <h1>Ingresá a tu comercio</h1>
      <p class="auth-copy">Usá el correo y la contraseña de tu cuenta autorizada.</p>
      <form class="auth-form" @submit.prevent="signIn">
        <label class="field-label">
          Correo electrónico
          <input
            v-model="loginForm.email"
            type="email"
            required
            maxlength="254"
            autocomplete="username"
            inputmode="email"
            autocapitalize="none"
          />
        </label>
        <label class="field-label">
          Contraseña
          <input
            v-model="loginForm.password"
            type="password"
            required
            maxlength="128"
            autocomplete="current-password"
          />
        </label>
        <p v-if="authError" class="form-error" role="alert">
          <CircleAlert :size="16" />{{ authError }}
        </p>
        <button class="button button-primary auth-submit" type="submit" :disabled="authLoading">
          <span v-if="authLoading" class="spinner"></span>
          {{ authLoading ? 'Ingresando…' : 'Iniciar sesión' }}
        </button>
      </form>
      <p class="auth-help">¿Necesitás una cuenta? Pedile al OWNER del comercio que la cree.</p>
    </div>
  </section>

  <div v-else class="app-shell">
    <aside class="sidebar">
      <a class="brand" href="#inicio" @click.prevent="section = 'home'">
        <img class="brand-logo" src="/fixale-logo.png" alt="FixAle soluciones digitales" />
      </a>

      <button
        class="store-switcher"
        type="button"
        :aria-label="`Editar los datos de ${businessProfile.name}`"
        @click="openBusinessSettings"
      >
        <span class="store-avatar">{{ businessInitials }}</span>
        <span class="store-copy">
          <strong>{{ businessProfile.name }}</strong>
          <small>{{ businessLocality || 'Ubicación pendiente' }}</small>
        </span>
        <ChevronRight :size="16" class="switch-chevron" />
      </button>

      <p class="nav-caption">MENÚ PRINCIPAL</p>
      <nav class="main-nav" aria-label="Navegación principal">
        <button
          v-for="item in visibleSections"
          :key="item.id"
          class="nav-item"
          :class="{ active: section === item.id }"
          type="button"
          @click="section = item.id"
        >
          <component :is="item.icon" :size="19" :stroke-width="1.8" />
          <span>{{ item.label }}</span>
          <span v-if="item.id === 'products' && products.length" class="nav-count">{{ products.length }}</span>
          <span v-if="item.id === 'suppliers' && suppliers.length" class="nav-count">{{ suppliers.length }}</span>
        </button>
      </nav>

      <div class="sidebar-bottom">
        <div class="sidebar-note">
          <div class="note-icon"><FileSpreadsheet :size="17" /></div>
          <strong>Precios al día</strong>
          <p>Próximamente vas a poder comparar las listas de tus proveedores.</p>
        </div>
        <div class="sidebar-address">
          <MapPin :size="15" />
          <span>{{ businessAddressLines || 'Dirección pendiente' }}</span>
        </div>
      </div>
    </aside>

    <main class="main-area">
      <header class="topbar">
        <div class="mobile-brand">
          <span class="brand-mark">{{ businessInitial }}<span>.</span></span>
          <strong>{{ businessProfile.name }}</strong>
        </div>
        <div class="topbar-date"><span class="status-dot"></span> {{ currentDate }}</div>
        <div class="account-actions">
          <button
            class="user-chip"
            type="button"
            aria-label="Cambiar contraseña"
            @click="openPasswordChange"
          >
            <span class="user-avatar">{{ currentUser.displayName.slice(0, 1).toLocaleUpperCase('es-AR') }}</span>
            <span>{{ currentUser.displayName }}</span>
          </button>
          <button class="icon-button account-logout" type="button" aria-label="Cerrar sesión" title="Cerrar sesión" @click="signOut">
            <LogOut :size="17" />
          </button>
        </div>
      </header>

      <div class="page-content">
        <div v-if="errorMessage" class="feedback feedback-error" role="alert">
          <CircleAlert :size="18" />
          <span>{{ errorMessage }} Revisá que la API y la base de datos estén iniciadas.</span>
          <button type="button" class="feedback-action" @click="loadData">Reintentar</button>
        </div>
        <div v-if="successMessage" class="feedback feedback-success" role="status">
          <Check :size="18" /><span>{{ successMessage }}</span>
          <button type="button" class="feedback-close" aria-label="Cerrar aviso" @click="successMessage = ''"><X :size="17" /></button>
        </div>

        <template v-if="section === 'home'">
          <section class="welcome-row">
            <div>
              <p class="eyebrow">PANEL DEL COMERCIO</p>
              <h1>{{ businessProfile.name }} <span class="wave">✳</span></h1>
              <p class="welcome-copy">Tu local, un poco más ordenado cada día.</p>
            </div>
            <button type="button" class="button button-primary desktop-add" @click="openNewProduct">
              <Plus :size="18" /> Agregar producto
            </button>
          </section>

          <section class="hero-card">
            <div class="hero-content">
              <span class="hero-kicker">{{ businessHeroKicker }}</span>
              <h2>Todo lo que necesitás<br class="desktop-break" /> para llevar el local.</h2>
              <p>Empezá por tu catálogo. Después vas a poder ordenar precios, stock y pedidos desde acá.</p>
              <button type="button" class="button button-light" @click="section = 'products'">
                Ir a productos <ArrowRight :size="17" />
              </button>
            </div>
            <div class="hero-art" aria-hidden="true">
              <div class="art-sun"></div>
              <div class="art-bag"><span>{{ businessInitial }}</span></div>
              <div class="art-leaf leaf-one"></div>
              <div class="art-leaf leaf-two"></div>
              <div class="art-spark spark-one">✳</div>
              <div class="art-spark spark-two">✦</div>
            </div>
          </section>

          <section class="overview-grid" aria-label="Resumen">
            <article class="overview-card">
              <div class="overview-icon icon-green"><Package :size="19" /></div>
              <div><p>Productos cargados</p><strong>{{ loading ? '—' : products.length }}</strong></div>
              <span class="card-caption">en el catálogo</span>
            </article>
            <article class="overview-card">
              <div class="overview-icon icon-gold"><Boxes :size="19" /></div>
              <div><p>Rubros</p><strong>{{ loading ? '—' : categories.length }}</strong></div>
              <span class="card-caption">de tu comercio</span>
            </article>
            <article class="overview-card overview-next">
              <div class="overview-icon icon-peach"><ClipboardCheck :size="19" /></div>
              <div><p>Siguiente paso</p><strong class="text-value">Cargar el stock</strong></div>
              <span class="card-caption">cuando tengas el catálogo</span>
            </article>
          </section>

          <section class="content-section category-section">
            <div class="section-heading">
              <div><p class="eyebrow">TU COMERCIO</p><h2>Rubros del local</h2></div>
              <button class="text-button" type="button" @click="section = 'products'">Ver catálogo <ArrowRight :size="16" /></button>
            </div>
            <div v-if="loading" class="category-grid">
              <div v-for="index in 4" :key="index" class="category-skeleton"></div>
            </div>
            <div v-else class="category-grid">
              <button
                v-for="(category, index) in categories"
                :key="category.id"
                class="category-card"
                :class="`category-tone-${index % 4}`"
                type="button"
                @click="selectCategory(category.id)"
              >
                <span class="category-symbol">{{ ['01', '02', '03', '04', '05', '06', '07', '08'][index] }}</span>
                <span class="category-name">{{ category.name }}</span>
                <span class="category-count">{{ categoryCounts.get(category.id) || 0 }} productos</span>
                <ChevronRight :size="16" class="category-arrow" />
              </button>
            </div>
          </section>

          <section class="content-section workflow-section">
            <div class="section-heading">
              <div><p class="eyebrow">PARA EMPEZAR</p><h2>Tu puesta en marcha</h2></div>
              <span class="progress-label">{{ products.length ? 'En progreso' : 'Primeros pasos' }}</span>
            </div>
            <div class="workflow-list">
              <button class="workflow-item" type="button" @click="section = 'products'">
                <span class="workflow-number complete">{{ products.length ? '✓' : '1' }}</span>
                <span class="workflow-copy"><strong>Cargá tus productos</strong><small>Armá el catálogo central de {{ businessProfile.name }}.</small></span>
                <span class="workflow-state">{{ products.length ? `${products.length} cargados` : 'Empezar' }}</span>
                <ChevronRight :size="17" />
              </button>
              <div class="workflow-item muted">
                <span class="workflow-number">2</span>
                <span class="workflow-copy"><strong>Contá el stock</strong><small>Registrá las cantidades físicas del local.</small></span>
                <span class="workflow-state">Siguiente</span>
                <ChevronRight :size="17" />
              </div>
              <button class="workflow-item" type="button" @click="section = 'suppliers'">
                <span class="workflow-number">3</span>
                <span class="workflow-copy"><strong>Sumá tus proveedores</strong><small>Compará listas y prepará pedidos.</small></span>
                <span class="workflow-state">Después</span>
                <ChevronRight :size="17" />
              </button>
            </div>
          </section>
        </template>

        <template v-else-if="section === 'products'">
          <section class="subpage-heading">
            <div>
              <p class="eyebrow">CATÁLOGO CENTRAL</p>
              <h1>Productos</h1>
              <p class="welcome-copy">Un solo lugar para organizar los productos y sus precios.</p>
            </div>
            <button type="button" class="button button-primary" @click="openNewProduct"><Plus :size="18" /> Agregar producto</button>
          </section>

          <section class="catalog-panel">
            <div class="catalog-toolbar">
              <label class="search-box">
                <Search :size="18" />
                <input v-model="search" type="search" placeholder="Buscar por nombre o código" aria-label="Buscar productos" />
                <kbd>⌘ K</kbd>
              </label>
              <span class="catalog-total">{{ loading ? 'Cargando…' : `${filteredProducts.length} productos` }}</span>
            </div>
            <div class="filter-row">
              <button type="button" class="filter-pill" :class="{ selected: !selectedCategory }" @click="selectedCategory = ''">Todos</button>
              <button
                v-for="category in categories"
                :key="category.id"
                type="button"
                class="filter-pill"
                :class="{ selected: selectedCategory === category.id }"
                @click="selectedCategory = selectedCategory === category.id ? '' : category.id"
              >{{ category.name }}</button>
            </div>

            <div v-if="loading" class="empty-state compact-empty"><div class="empty-symbol"><Package :size="23" /></div><h3>Cargando catálogo</h3></div>
            <div v-else-if="filteredProducts.length" class="product-list">
              <article v-for="product in filteredProducts" :key="product.id" class="product-row">
                <div class="product-monogram">{{ product.name.slice(0, 1).toLocaleUpperCase('es-AR') }}</div>
                <div class="product-main"><strong>{{ product.name }}</strong><span>{{ product.category.name }} · {{ product.internalCode || 'Sin código' }}</span></div>
                <div class="product-unit">{{ product.unit }}</div>
                <div class="product-price">{{ formatMoney(product.salePrice) }}</div>
                <button class="icon-button edit-button" type="button" :aria-label="`Editar ${product.name}`" @click="openEditProduct(product)"><Pencil :size="16" /></button>
                <button class="icon-button archive-button" type="button" :aria-label="`Archivar ${product.name}`" @click="archiveProduct(product)"><Archive :size="17" /></button>
              </article>
            </div>
            <div v-else class="empty-state">
              <div class="empty-symbol"><Package :size="24" /></div>
              <p class="eyebrow">CATÁLOGO</p>
              <h3>{{ search || selectedCategory ? 'No encontramos productos' : 'Todavía no hay productos' }}</h3>
              <p>{{ search || selectedCategory ? 'Probá otra búsqueda o elegí otro rubro.' : 'Agregá el primero para empezar a ordenar el catálogo.' }}</p>
              <button v-if="!search && !selectedCategory" type="button" class="button button-primary" @click="openNewProduct"><Plus :size="17" /> Agregar primer producto</button>
              <button v-else type="button" class="text-button" @click="search = ''; selectedCategory = ''">Limpiar filtros <ArrowRight :size="16" /></button>
            </div>
          </section>
        </template>

        <template v-else-if="section === 'suppliers'">
          <section class="subpage-heading">
            <div>
              <p class="eyebrow">COMPRAS Y LISTAS</p>
              <h1>Proveedores</h1>
              <p class="welcome-copy">Organizá tus contactos y prepará la comparación de precios.</p>
            </div>
            <button type="button" class="button button-primary" @click="openNewSupplier"><Plus :size="18" /> Agregar proveedor</button>
          </section>

          <section class="catalog-panel">
            <div class="catalog-toolbar">
              <label class="search-box">
                <Search :size="18" />
                <input v-model="supplierSearch" type="search" placeholder="Buscar por proveedor o contacto" aria-label="Buscar proveedores" />
              </label>
              <span class="catalog-total">{{ loading ? 'Cargando…' : `${filteredSuppliers.length} proveedores` }}</span>
            </div>

            <div v-if="loading" class="empty-state compact-empty"><div class="empty-symbol"><Truck :size="23" /></div><h3>Cargando proveedores</h3></div>
            <div v-else-if="filteredSuppliers.length" class="supplier-list">
              <article v-for="supplier in filteredSuppliers" :key="supplier.id" class="supplier-row">
                <div class="supplier-monogram">{{ supplier.name.slice(0, 1).toLocaleUpperCase('es-AR') }}</div>
                <div class="supplier-main">
                  <strong>{{ supplier.name }}</strong>
                  <span>{{ supplier.contactName || 'Contacto pendiente' }}</span>
                </div>
                <div class="supplier-contact">
                  <span v-if="supplier.phone"><span class="contact-label">TEL</span>{{ supplier.phone }}</span>
                  <span v-if="supplier.email"><span class="contact-label">MAIL</span>{{ supplier.email }}</span>
                  <span v-if="!supplier.phone && !supplier.email" class="contact-missing">Sin datos de contacto</span>
                </div>
                <button class="icon-button edit-button" type="button" :aria-label="`Editar ${supplier.name}`" @click="openEditSupplier(supplier)"><Pencil :size="16" /></button>
                <button class="icon-button archive-button" type="button" :aria-label="`Archivar ${supplier.name}`" @click="archiveSupplier(supplier)"><Archive :size="17" /></button>
              </article>
            </div>
            <div v-else class="empty-state">
              <div class="empty-symbol"><Truck :size="24" /></div>
              <p class="eyebrow">PROVEEDORES</p>
              <h3>{{ supplierSearch ? 'No encontramos proveedores' : 'Todavía no hay proveedores' }}</h3>
              <p>{{ supplierSearch ? 'Probá otra búsqueda.' : 'Agregá tus proveedores para empezar a recibir y comparar sus listas.' }}</p>
              <button v-if="!supplierSearch" type="button" class="button button-primary" @click="openNewSupplier"><Plus :size="17" /> Agregar primer proveedor</button>
              <button v-else type="button" class="text-button" @click="supplierSearch = ''">Limpiar búsqueda <ArrowRight :size="16" /></button>
            </div>
          </section>
        </template>

        <template v-else-if="section === 'users' && currentUser.role === 'OWNER'">
          <section class="subpage-heading">
            <div>
              <p class="eyebrow">ACCESO AL ERP</p>
              <h1>Usuarios y permisos</h1>
              <p class="welcome-copy">Creá cuentas individuales y desactivá accesos cuando ya no se necesiten.</p>
            </div>
          </section>

          <div class="user-management-grid">
            <section class="catalog-panel user-create-panel">
              <div class="user-panel-heading">
                <p class="eyebrow">NUEVA CUENTA</p>
                <h2>Invitar a una persona</h2>
                <p>Compartí la contraseña inicial de forma segura. Luego puede cambiarla desde su perfil.</p>
              </div>
              <form class="user-create-form" @submit.prevent="createUser">
                <label class="field-label">Nombre
                  <input v-model="userForm.displayName" required minlength="2" maxlength="120" autocomplete="name" />
                </label>
                <label class="field-label">Correo electrónico
                  <input v-model="userForm.email" type="email" required maxlength="254" autocomplete="email" autocapitalize="none" />
                </label>
                <label class="field-label">Rol
                  <select v-model="userForm.role">
                    <option value="STAFF">STAFF · operación diaria</option>
                    <option value="OWNER">OWNER · administración completa</option>
                  </select>
                </label>
                <p class="role-explainer">
                  STAFF puede trabajar con productos, proveedores, stock y pedidos. OWNER también administra cuentas y datos del comercio.
                </p>
                <label class="field-label">Contraseña inicial
                  <input v-model="userForm.password" type="password" required minlength="12" maxlength="128" autocomplete="new-password" />
                  <small>Mínimo 12 caracteres.</small>
                </label>
                <label class="field-label">Repetir contraseña
                  <input v-model="userForm.confirmPassword" type="password" required minlength="12" maxlength="128" autocomplete="new-password" />
                </label>
                <p v-if="usersError" class="form-error" role="alert"><CircleAlert :size="16" />{{ usersError }}</p>
                <button class="button button-primary" type="submit" :disabled="usersSaving">
                  {{ usersSaving ? 'Creando cuenta…' : 'Crear cuenta' }}
                </button>
              </form>
            </section>

            <section class="catalog-panel user-list-panel">
              <div class="catalog-toolbar">
                <div>
                  <p class="eyebrow">CUENTAS DEL COMERCIO</p>
                  <h2 class="user-list-title">Acceso autorizado</h2>
                </div>
                <button class="text-button" type="button" :disabled="usersLoading" @click="loadUsers">
                  {{ usersLoading ? 'Actualizando…' : 'Actualizar' }}
                </button>
              </div>
              <div v-if="usersLoading" class="empty-state compact-empty"><p>Cargando cuentas…</p></div>
              <div v-else-if="managedUsers.length" class="managed-user-list">
                <article v-for="user in managedUsers" :key="user.id" class="managed-user-row">
                  <span class="user-avatar">{{ user.displayName.slice(0, 1).toLocaleUpperCase('es-AR') }}</span>
                  <div class="managed-user-copy">
                    <strong>{{ user.displayName }}<small v-if="user.id === currentUser.id">Vos</small></strong>
                    <span>{{ user.email }}</span>
                  </div>
                  <div class="managed-user-actions">
                    <label class="sr-only" :for="`role-${user.id}`">Rol de {{ user.displayName }}</label>
                    <select
                      :id="`role-${user.id}`"
                      :value="user.role"
                      :disabled="user.id === currentUser.id"
                      @change="changeUserRole(user, $event)"
                    >
                      <option value="STAFF">STAFF</option>
                      <option value="OWNER">OWNER</option>
                    </select>
                    <span class="user-state" :class="{ inactive: !user.isActive }">
                      {{ user.isActive ? 'Activa' : 'Desactivada' }}
                    </span>
                    <button
                      v-if="user.id !== currentUser.id"
                      class="text-button user-toggle"
                      type="button"
                      @click="updateManagedUser(user, { isActive: !user.isActive })"
                    >{{ user.isActive ? 'Desactivar' : 'Activar' }}</button>
                  </div>
                </article>
              </div>
              <div v-else class="empty-state compact-empty">
                <p>No hay cuentas para mostrar.</p>
              </div>
              <p v-if="usersError" class="user-list-error" role="alert">{{ usersError }}</p>
              <p class="user-security-note">Debe quedar al menos un OWNER activo. Al desactivar una cuenta se cierran sus sesiones.</p>
            </section>
          </div>
        </template>

        <template v-else-if="section === 'stock'">
          <section class="subpage-heading">
            <div><p class="eyebrow">CONTEO FÍSICO</p><h1>Stock</h1><p class="welcome-copy">El stock del sistema se va a basar en los conteos reales del local.</p></div>
          </section>
          <section class="coming-panel">
            <div class="coming-illustration"><Boxes :size="34" /></div>
            <p class="eyebrow">PRÓXIMO MÓDULO</p>
            <h2>Conteos simples, desde el teléfono.</h2>
            <p>Vamos a poder registrar cantidades por producto, guardar cada conteo y señalar cuándo un dato quedó desactualizado.</p>
            <button type="button" class="button button-primary" :disabled="!products.length" @click="section = 'products'">
              {{ products.length ? 'Revisar catálogo' : 'Primero cargá productos' }} <ArrowRight :size="17" />
            </button>
          </section>
        </template>

        <template v-else-if="section === 'business'">
          <section class="subpage-heading">
            <div>
              <p class="eyebrow">PERFIL DEL COMERCIO</p>
              <h1>Mi comercio</h1>
              <p class="welcome-copy">Estos datos aparecen en el panel y en la identificación del local.</p>
            </div>
          </section>

          <section class="catalog-panel business-profile-panel">
            <form class="business-profile-form" @submit.prevent="saveBusinessProfile">
              <label class="field-label">
                Nombre del comercio
                <input v-model="businessForm.name" type="text" minlength="2" maxlength="120" autocomplete="organization" required />
              </label>

              <label class="field-label">
                Dirección
                <input v-model="businessForm.address" type="text" maxlength="180" autocomplete="street-address" placeholder="Calle y altura" />
              </label>

              <div class="form-two-columns">
                <label class="field-label">
                  Localidad
                  <input v-model="businessForm.city" type="text" maxlength="100" autocomplete="address-level2" />
                </label>
                <label class="field-label">
                  Provincia
                  <input v-model="businessForm.province" type="text" maxlength="100" autocomplete="address-level1" />
                </label>
              </div>

              <div class="form-two-columns">
                <label class="field-label">
                  Código postal
                  <input v-model="businessForm.postalCode" type="text" maxlength="20" autocomplete="postal-code" />
                </label>
                <label class="field-label">
                  Teléfono
                  <input v-model="businessForm.phone" type="tel" maxlength="40" autocomplete="tel" />
                </label>
              </div>

              <p v-if="businessFormError" class="form-error" role="alert">
                <CircleAlert :size="15" /> {{ businessFormError }}
              </p>

              <div class="modal-actions">
                <button class="button button-quiet" type="button" @click="section = 'home'">Cancelar</button>
                <button class="button button-primary" type="submit" :disabled="businessSaving">
                  {{ businessSaving ? 'Guardando…' : 'Guardar cambios' }}
                </button>
              </div>
            </form>
          </section>
        </template>

        <template v-else-if="section === 'orders'">
          <section class="subpage-heading">
            <div><p class="eyebrow">PROVEEDORES</p><h1>Pedidos</h1><p class="welcome-copy">Prepará pedidos sugeridos y controlá lo que llega al local.</p></div>
          </section>
          <section class="coming-panel order-panel">
            <div class="coming-illustration"><ShoppingCart :size="34" /></div>
            <p class="eyebrow">PRÓXIMO MÓDULO</p>
            <h2>De la sugerencia al control de entrega.</h2>
            <p>El sistema tendrá en cuenta el stock ideal, el último conteo y las cantidades que ya estén pedidas. Después podrás marcar faltantes o entregas parciales.</p>
            <button type="button" class="button button-primary" @click="section = 'products'">Ir al catálogo <ArrowRight :size="17" /></button>
          </section>
        </template>

        <footer class="page-footer">
          <span>{{ businessProfile.name }}</span>
          <span>{{ businessFullAddress || 'Dirección pendiente de configurar' }}</span>
        </footer>
      </div>
    </main>

    <nav class="mobile-nav" aria-label="Navegación móvil">
      <button v-for="item in visibleSections" :key="item.id" type="button" :class="{ active: section === item.id }" @click="section = item.id">
        <component :is="item.icon" :size="20" :stroke-width="1.9" /><span>{{ item.label }}</span>
      </button>
    </nav>

    <Transition name="modal">
      <div v-if="modalOpen" class="modal-backdrop" @click.self="modalOpen = false" @keydown.esc="modalOpen = false">
        <section class="product-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div class="modal-header">
            <div><p class="eyebrow">CATÁLOGO · {{ businessProfile.name.toLocaleUpperCase('es-AR') }}</p><h2 id="modal-title">{{ editingProduct ? 'Editar producto' : 'Nuevo producto' }}</h2></div>
            <button type="button" class="icon-button close-modal" aria-label="Cerrar" @click="modalOpen = false"><X :size="20" /></button>
          </div>
          <p class="modal-intro">Cargá los datos que ya tengas. El precio y el stock ideal se pueden completar más adelante.</p>
          <form class="product-form" @submit.prevent="saveProduct">
            <label class="field-label">Nombre del producto <span>*</span>
              <input v-model="form.name" autofocus required maxlength="120" placeholder="Ej. Queso cremoso" />
            </label>
            <div class="form-two-columns">
              <label class="field-label">Rubro <span>*</span>
                <select v-model="form.categoryId" required>
                  <option value="" disabled>Elegir rubro</option>
                  <option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}</option>
                </select>
              </label>
              <label class="field-label">Unidad de venta
                <select v-model="form.unit">
                  <option value="unidad">Unidad</option>
                  <option value="kg">Kilogramo</option>
                  <option value="g">Gramo</option>
                  <option value="litro">Litro</option>
                  <option value="pack">Pack</option>
                  <option value="caja">Caja</option>
                </select>
              </label>
            </div>
            <div class="form-two-columns">
              <label class="field-label">Código interno
                <input v-model="form.internalCode" maxlength="60" placeholder="Opcional" />
              </label>
              <label class="field-label">Código de barras
                <input v-model="form.barcode" maxlength="60" inputmode="numeric" placeholder="Opcional" />
              </label>
            </div>
            <div class="form-two-columns">
              <label class="field-label">Precio de venta <span class="optional">ARS · opcional</span>
                <input v-model="form.salePrice" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0,00" />
              </label>
              <label class="field-label">Stock ideal <span class="optional">opcional</span>
                <input v-model="form.idealStock" type="number" min="0" step="0.001" inputmode="decimal" placeholder="0" />
              </label>
            </div>
            <p v-if="formError" class="form-error" role="alert"><CircleAlert :size="16" />{{ formError }}</p>
            <div class="modal-actions">
              <button type="button" class="button button-quiet" @click="modalOpen = false">Cancelar</button>
              <button type="submit" class="button button-primary" :disabled="saving">
                <span v-if="saving" class="spinner"></span><Check v-else :size="17" />
                {{ saving ? 'Guardando…' : editingProduct ? 'Guardar cambios' : 'Guardar producto' }}
              </button>
            </div>
          </form>
        </section>
      </div>
    </Transition>

    <Transition name="modal">
      <div v-if="supplierModalOpen" class="modal-backdrop" @click.self="supplierModalOpen = false" @keydown.esc="supplierModalOpen = false">
        <section class="product-modal" role="dialog" aria-modal="true" aria-labelledby="supplier-modal-title">
          <div class="modal-header">
            <div><p class="eyebrow">COMPRAS FIONA</p><h2 id="supplier-modal-title">{{ editingSupplier ? 'Editar proveedor' : 'Nuevo proveedor' }}</h2></div>
            <button type="button" class="icon-button close-modal" aria-label="Cerrar" @click="supplierModalOpen = false"><X :size="20" /></button>
          </div>
          <p class="modal-intro">Guardá los datos que te ayuden a identificarlo y recibir sus listas.</p>
          <form class="product-form" @submit.prevent="saveSupplier">
            <label class="field-label">Nombre del proveedor <span>*</span>
              <input v-model="supplierForm.name" autofocus required maxlength="120" placeholder="Ej. Distribuidora del Valle" />
            </label>
            <div class="form-two-columns">
              <label class="field-label">Persona de contacto
                <input v-model="supplierForm.contactName" maxlength="120" placeholder="Opcional" />
              </label>
              <label class="field-label">Teléfono / WhatsApp
                <input v-model="supplierForm.phone" type="tel" maxlength="50" inputmode="tel" placeholder="Opcional" />
              </label>
            </div>
            <label class="field-label">Correo electrónico
              <input v-model="supplierForm.email" type="email" maxlength="160" placeholder="proveedor@ejemplo.com" />
            </label>
            <label class="field-label">Notas
              <textarea v-model="supplierForm.notes" maxlength="600" rows="3" placeholder="Días de entrega, condiciones o recordatorios"></textarea>
            </label>
            <p v-if="supplierFormError" class="form-error" role="alert"><CircleAlert :size="16" />{{ supplierFormError }}</p>
            <div class="modal-actions">
              <button type="button" class="button button-quiet" @click="supplierModalOpen = false">Cancelar</button>
              <button type="submit" class="button button-primary" :disabled="supplierSaving">
                <span v-if="supplierSaving" class="spinner"></span><Check v-else :size="17" />
                {{ supplierSaving ? 'Guardando…' : editingSupplier ? 'Guardar cambios' : 'Guardar proveedor' }}
              </button>
            </div>
          </form>
        </section>
      </div>
    </Transition>

    <Transition name="modal">
      <div v-if="passwordModalOpen" class="modal-backdrop" @click.self="passwordModalOpen = false" @keydown.esc="passwordModalOpen = false">
        <section class="product-modal" role="dialog" aria-modal="true" aria-labelledby="password-modal-title">
          <div class="modal-header">
            <div><p class="eyebrow">SEGURIDAD DE LA CUENTA</p><h2 id="password-modal-title">Cambiar contraseña</h2></div>
            <button type="button" class="icon-button close-modal" aria-label="Cerrar" @click="passwordModalOpen = false"><X :size="20" /></button>
          </div>
          <p class="modal-intro">Al guardar, se cerrarán las sesiones en otros dispositivos y tendrás que volver a ingresar.</p>
          <form class="product-form" @submit.prevent="changePassword">
            <label class="field-label">Contraseña actual
              <input v-model="passwordForm.current" type="password" required maxlength="128" autocomplete="current-password" />
            </label>
            <label class="field-label">Nueva contraseña
              <input v-model="passwordForm.next" type="password" required minlength="12" maxlength="128" autocomplete="new-password" />
              <small>Usá al menos 12 caracteres.</small>
            </label>
            <label class="field-label">Repetir contraseña nueva
              <input v-model="passwordForm.confirm" type="password" required minlength="12" maxlength="128" autocomplete="new-password" />
            </label>
            <p v-if="passwordError" class="form-error" role="alert"><CircleAlert :size="16" />{{ passwordError }}</p>
            <div class="modal-actions">
              <button type="button" class="button button-quiet" @click="passwordModalOpen = false">Cancelar</button>
              <button type="submit" class="button button-primary" :disabled="passwordSaving">
                {{ passwordSaving ? 'Actualizando…' : 'Cambiar contraseña' }}
              </button>
            </div>
          </form>
        </section>
      </div>
    </Transition>

  </div>
</template>
