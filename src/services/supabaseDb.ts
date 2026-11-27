import { supabase } from './supabase';

/**
 * Mengubah baris tabel `services` dari Supabase (snake_case) ke format UI (camelCase).
 */
const mapServiceRow = (row: any) => ({
  id: row.id,
  name: row.name,
  description: row.description || '',
  duration: row.duration || '2 - 3 Hari',
  price: String(row.price ?? 0),
  image: row.image || '',
  isActive: row.is_active !== false,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

/**
 * Mengubah baris tabel `orders` dari Supabase (snake_case) ke format UI (camelCase).
 */
const mapOrderRow = (row: any) => ({
  id: row.id,
  orderNumber: row.order_number,
  userId: row.user_id,
  pickupDate: row.pickup_date,
  deliveryDate: row.delivery_date,
  status: row.status,
  totalAmount: Number(row.total_amount ?? 0),
  notes: row.notes || '',
  orderItems: Array.isArray(row.order_items) ? row.order_items : [],
  payment: {
    id: row.id,
    paymentMethod: row.payment_method || 'DANA',
    paymentStatus: row.payment_status || 'MENUNGGU_PEMBAYARAN',
    amount: Number(row.total_amount ?? 0),
    paymentProof: row.payment_proof || null,
    paidAt: null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  },
  tracking: Array.isArray(row.tracking) ? row.tracking : [],
  galleries: [],
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const supabaseDb = {
  // =========================================================================
  // SERVICES (SELECT, INSERT, UPDATE, DELETE)
  // =========================================================================
  async getServices(includeInactive = false) {
    let query = supabase.from('services').select('*').order('id', { ascending: true });
    if (!includeInactive) {
      query = query.eq('is_active', true);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return {
      success: true,
      data: (data || []).map(mapServiceRow),
    };
  },

  async getServiceDetail(id: number | string) {
    const { data, error } = await supabase
      .from('services')
      .select('*')
      .eq('id', Number(id))
      .single();
    if (error) throw new Error(error.message);
    return {
      success: true,
      data: mapServiceRow(data),
    };
  },

  async createService(payload: any) {
    const { data, error } = await supabase
      .from('services')
      .insert({
        name: payload.name,
        description: payload.description || '',
        duration: payload.duration || '2 - 3 Hari',
        price: Number(payload.price || 0),
        image: payload.image || '',
        is_active: payload.isActive !== false,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { success: true, data: mapServiceRow(data) };
  },

  async updateService(id: number | string, payload: any) {
    const { data, error } = await supabase
      .from('services')
      .update({
        name: payload.name,
        description: payload.description || '',
        duration: payload.duration || '2 - 3 Hari',
        price: Number(payload.price || 0),
        image: payload.image || '',
        is_active: payload.isActive !== false,
        updated_at: new Date().toISOString(),
      })
      .eq('id', Number(id))
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { success: true, data: mapServiceRow(data) };
  },

  async deleteService(id: number | string) {
    const { error } = await supabase.from('services').delete().eq('id', Number(id));
    if (error) throw new Error(error.message);
    return { success: true, message: 'Layanan berhasil dihapus.' };
  },

  // =========================================================================
  // ORDERS (SELECT, INSERT, UPDATE, DELETE) - Terhubung dengan auth.uid() & RLS
  // =========================================================================
  async getMyOrders() {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      throw new Error('Sesi pengguna tidak ditemukan. Silakan login kembali.');
    }

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    return {
      success: true,
      data: (data || []).map(mapOrderRow),
    };
  },

  async getOrderDetail(idOrNumber: string | number) {
    const isNumeric = /^\d+$/.test(String(idOrNumber));
    const query = supabase.from('orders').select('*');
    const { data, error } = isNumeric
      ? await query.eq('id', Number(idOrNumber)).single()
      : await query.eq('order_number', String(idOrNumber)).single();

    if (error) throw new Error(error.message);
    return {
      success: true,
      data: mapOrderRow(data),
    };
  },

  async createOrder(rawPayload: any) {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      throw new Error('Anda harus login untuk membuat pesanan.');
    }

    // Parse items bila dikirim dalam bentuk FormData (seperti pada BookingScreen.js)
    let parsedItems: any[] = [];
    let paymentMethod = 'DANA';
    let notes = '';
    let pickupDate = new Date(Date.now() + 86400000).toISOString();

    if (typeof FormData !== 'undefined' && rawPayload instanceof FormData) {
      const itemsRaw = (rawPayload as any).get('items');
      parsedItems = typeof itemsRaw === 'string' ? JSON.parse(itemsRaw) : [];
      paymentMethod = String((rawPayload as any).get('paymentMethod') || 'DANA');
      notes = String((rawPayload as any).get('notes') || '');
      pickupDate = String((rawPayload as any).get('pickupDate') || pickupDate);
    } else if (rawPayload) {
      parsedItems = Array.isArray(rawPayload.items)
        ? rawPayload.items
        : typeof rawPayload.items === 'string'
        ? JSON.parse(rawPayload.items)
        : [];
      paymentMethod = rawPayload.paymentMethod || 'DANA';
      notes = rawPayload.notes || '';
      pickupDate = rawPayload.pickupDate || pickupDate;
    }

    // Ambil harga layanan terbaru dari Supabase agar total akurat
    const { data: servicesData } = await supabase.from('services').select('*');
    const serviceList = servicesData || [];

    const orderItems = parsedItems.map((item: any, idx: number) => {
      const svc = serviceList.find((s: any) => String(s.id) === String(item.serviceId));
      const unitPrice = Number(svc?.price ?? item.price ?? 35000);
      return {
        id: Date.now() + idx,
        serviceId: svc?.id || item.serviceId,
        service: svc ? mapServiceRow(svc) : undefined,
        shoeBrand: item.shoeBrand || 'Sneakers',
        shoeColor: item.shoeColor || 'Bebas',
        shoeSize: item.shoeSize || '42',
        notes: item.notes || '',
        price: unitPrice,
        quantity: Number(item.quantity || 1),
      };
    });

    const subtotal = orderItems.reduce(
      (sum: number, item: any) => sum + item.price * item.quantity,
      0
    );
    const deliveryFee = 10000;
    const totalAmount = subtotal + deliveryFee;

    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `ORD-${dateStr}-${randomSuffix}`;

    const initialTracking = [
      {
        id: Date.now(),
        status: 'MENUNGGU',
        description: 'Pesanan dibuat. Menunggu konfirmasi kurir jemput.',
        updatedBy: 'Sistem',
        createdAt: now.toISOString(),
      },
    ];

    const { data, error } = await supabase
      .from('orders')
      .insert({
        order_number: orderNumber,
        user_id: user.id,
        pickup_date: pickupDate,
        status: 'MENUNGGU',
        total_amount: totalAmount,
        notes,
        payment_method: paymentMethod,
        payment_status: 'MENUNGGU_PEMBAYARAN',
        order_items: orderItems,
        tracking: initialTracking,
      })
      .select()
      .single();

    if (error) throw new Error(error.message);
    return {
      success: true,
      message: 'Pesanan berhasil disimpan ke Supabase.',
      data: mapOrderRow(data),
    };
  },

  async cancelOrder(orderId: number | string) {
    const { data: existing, error: fetchErr } = await supabase
      .from('orders')
      .select('tracking')
      .eq('id', Number(orderId))
      .single();

    if (fetchErr) throw new Error(fetchErr.message);

    const updatedTracking = [
      ...(Array.isArray(existing?.tracking) ? existing.tracking : []),
      {
        id: Date.now(),
        status: 'DIBATALKAN',
        description: 'Pesanan dibatalkan oleh pengguna.',
        updatedBy: 'Customer',
        createdAt: new Date().toISOString(),
      },
    ];

    const { data, error } = await supabase
      .from('orders')
      .update({
        status: 'DIBATALKAN',
        tracking: updatedTracking,
        updated_at: new Date().toISOString(),
      })
      .eq('id', Number(orderId))
      .select()
      .single();

    if (error) throw new Error(error.message);
    return {
      success: true,
      message: 'Pesanan berhasil dibatalkan.',
      data: mapOrderRow(data),
    };
  },

  async deleteOrder(orderId: number | string) {
    const { error } = await supabase.from('orders').delete().eq('id', Number(orderId));
    if (error) throw new Error(error.message);
    return {
      success: true,
      message: 'Pesanan berhasil dihapus permanen.',
    };
  },

  // =========================================================================
  // ADMIN ORDERS & REPORTS
  // =========================================================================
  async getAdminOrders(status?: string, search?: string) {
    let query = supabase.from('orders').select('*').order('created_at', { ascending: false });
    if (status && status !== 'SEMUA' && status !== 'ALL') {
      query = query.eq('status', status);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);

    let mapped = (data || []).map(mapOrderRow);
    if (search) {
      const q = search.toLowerCase();
      mapped = mapped.filter(
        (o: any) =>
          o.orderNumber.toLowerCase().includes(q) ||
          (o.notes && o.notes.toLowerCase().includes(q))
      );
    }
    return { success: true, data: mapped };
  },

  async updateOrderStatus(orderId: number | string, newStatus: string, notes?: string) {
    const { data: existing, error: fetchErr } = await supabase
      .from('orders')
      .select('tracking')
      .eq('id', Number(orderId))
      .single();

    if (fetchErr) throw new Error(fetchErr.message);

    const updatedTracking = [
      ...(Array.isArray(existing?.tracking) ? existing.tracking : []),
      {
        id: Date.now(),
        status: newStatus,
        description: notes || `Status pesanan diubah menjadi ${newStatus}.`,
        updatedBy: 'Admin Shoes',
        createdAt: new Date().toISOString(),
      },
    ];

    const { data, error } = await supabase
      .from('orders')
      .update({
        status: newStatus,
        tracking: updatedTracking,
        updated_at: new Date().toISOString(),
      })
      .eq('id', Number(orderId))
      .select()
      .single();

    if (error) throw new Error(error.message);
    return {
      success: true,
      message: `Status order diperbarui ke ${newStatus}.`,
      data: mapOrderRow(data),
    };
  },

  async getAdminDashboard() {
    const { data: ordersData, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);

    const { count: customerCount } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'CUSTOMER');

    const orders = (ordersData || []).map(mapOrderRow);
    const totalOrders = orders.length;
    const pendingOrders = orders.filter((o: any) => o.status === 'MENUNGGU').length;
    const inProcessOrders = orders.filter((o: any) =>
      ['DIPROSES', 'DICUCI', 'DRYING', 'FINISHING'].includes(o.status)
    ).length;
    const completedOrders = orders.filter((o: any) => o.status === 'SELESAI').length;
    const cancelledOrders = orders.filter((o: any) => o.status === 'DIBATALKAN').length;
    const totalRevenue = orders
      .filter((o: any) => o.status === 'SELESAI' || o.payment?.paymentStatus === 'SUDAH_DIBAYAR')
      .reduce((sum: number, o: any) => sum + Number(o.totalAmount || 0), 0);

    return {
      success: true,
      data: {
        stats: {
          totalRevenue,
          totalOrders,
          pendingOrders,
          inProcessOrders,
          completedOrders,
          cancelledOrders,
          totalCustomers: customerCount || 0,
        },
        recentOrders: orders.slice(0, 5),
      },
    };
  },

  async getReports() {
    const { data: ordersData, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);

    const orders = (ordersData || []).map(mapOrderRow);
    const paidOrders = orders.filter(
      (o: any) => o.status === 'SELESAI' || o.payment?.paymentStatus === 'SUDAH_DIBAYAR'
    );
    const totalIncome = paidOrders.reduce(
      (sum: number, o: any) => sum + Number(o.totalAmount || 0),
      0
    );

    const serviceMap: Record<string, { serviceName: string; totalQuantity: number; totalRevenue: number }> = {};
    paidOrders.forEach((o: any) => {
      const items = o.orderItems || [];
      items.forEach((item: any) => {
        const sName = item.service?.name || 'Deep Cleaning';
        const qty = item.quantity || 1;
        const rev = Number(item.price || 35000) * qty;
        if (!serviceMap[sName]) {
          serviceMap[sName] = { serviceName: sName, totalQuantity: 0, totalRevenue: 0 };
        }
        serviceMap[sName].totalQuantity += qty;
        serviceMap[sName].totalRevenue += rev;
      });
    });

    const transactions = paidOrders.map((o: any) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      totalAmount: o.totalAmount,
      date: o.createdAt,
      paymentMethod: o.payment?.paymentMethod || 'DANA',
    }));

    return {
      success: true,
      data: {
        summary: { totalIncome, totalPaidOrders: paidOrders.length },
        serviceBreakdown: Object.values(serviceMap).sort((a, b) => b.totalRevenue - a.totalRevenue),
        transactions,
        totalOrders: orders.length,
        totalRevenue: totalIncome,
        orders,
      },
    };
  },
};

export default supabaseDb;
