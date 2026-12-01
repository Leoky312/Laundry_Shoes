import initialOrders from '../data/orders.json';
import initialServices from '../data/services.json';
import initialUsers from '../data/users.json';
import Storage from './storage';

// In-Memory state for mock session with local AsyncStorage/LocalStorage persistence
let mockUsers = [...initialUsers];
let mockServices = [...initialServices];
let mockOrders = [...initialOrders];
let mockPushTokens: any[] = [];
let mockNotificationLogs: any[] = [];

let isOrdersLoadedFromStorage = false;
let isServicesLoadedFromStorage = false;
let isUsersLoadedFromStorage = false;
let isPushTokensLoadedFromStorage = false;
let isNotificationLogsLoadedFromStorage = false;

const loadOrdersFromStorage = async () => {
  if (isOrdersLoadedFromStorage) return;
  try {
    const saved = await Storage.getItem('@mock_orders');
    if (saved) {
      mockOrders = JSON.parse(saved);
    } else {
      mockOrders = [...initialOrders];
      await Storage.setItem('@mock_orders', JSON.stringify(mockOrders));
    }
  } catch (_e) {
    // fallback
  } finally {
    isOrdersLoadedFromStorage = true;
  }
};

const saveOrdersToStorage = async () => {
  try {
    await Storage.setItem('@mock_orders', JSON.stringify(mockOrders));
  } catch (_e) {
    // fallback
  }
};

const loadServicesFromStorage = async () => {
  if (isServicesLoadedFromStorage) return;
  try {
    const saved = await Storage.getItem('@mock_services');
    if (saved) {
      mockServices = JSON.parse(saved);
    } else {
      mockServices = [...initialServices];
      await Storage.setItem('@mock_services', JSON.stringify(mockServices));
    }
  } catch (_e) {
    // fallback
  } finally {
    isServicesLoadedFromStorage = true;
  }
};

const saveServicesToStorage = async () => {
  try {
    await Storage.setItem('@mock_services', JSON.stringify(mockServices));
  } catch (_e) {
    // fallback
  }
};

const loadUsersFromStorage = async () => {
  if (isUsersLoadedFromStorage) return;
  try {
    const saved = await Storage.getItem('@mock_users');
    if (saved) {
      mockUsers = JSON.parse(saved);
      // Validasi dan perbaiki jika ada akun admin yang tertimpa atau role tertukar
      const adminExists = mockUsers.some((u) => u.email === 'admin@laundryshoes.com' && u.role === 'ADMIN');
      if (!adminExists) {
        mockUsers = [...initialUsers];
        await Storage.setItem('@mock_users', JSON.stringify(mockUsers));
      } else {
        mockUsers = mockUsers.map((u) => {
          if (u.email.toLowerCase() === 'customer@gmail.com') {
            return { ...u, role: 'CUSTOMER' as const };
          }
          if (u.email.toLowerCase() === 'admin@laundryshoes.com') {
            return { ...u, role: 'ADMIN' as const, name: 'Admin Shoes' };
          }
          return u;
        });
      }
    } else {
      mockUsers = [...initialUsers];
      await Storage.setItem('@mock_users', JSON.stringify(mockUsers));
    }
  } catch (_e) {
    // fallback
  } finally {
    isUsersLoadedFromStorage = true;
  }
};

const saveUsersToStorage = async () => {
  try {
    await Storage.setItem('@mock_users', JSON.stringify(mockUsers));
  } catch (_e) {
    // fallback
  }
};

const base64UrlEncode = (str: string): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  let output = '';
  const utf8Str = unescape(encodeURIComponent(str));
  for (let i = 0; i < utf8Str.length; i += 3) {
    const b1 = utf8Str.charCodeAt(i);
    const b2 = i + 1 < utf8Str.length ? utf8Str.charCodeAt(i + 1) : NaN;
    const b3 = i + 2 < utf8Str.length ? utf8Str.charCodeAt(i + 2) : NaN;

    const e1 = b1 >> 2;
    const e2 = ((b1 & 3) << 4) | (isNaN(b2) ? 0 : b2 >> 4);
    const e3 = isNaN(b2) ? 64 : ((b2 & 15) << 2) | (isNaN(b3) ? 0 : b3 >> 6);
    const e4 = isNaN(b3) ? 64 : b3 & 63;

    output += chars.charAt(e1) + chars.charAt(e2) + chars.charAt(e3) + chars.charAt(e4);
  }
  return output.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const generateMockJwt = (user: any): string => {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    iat: now,
    exp: now + 7 * 24 * 60 * 60, // Aktif 7 hari
  };
  const hB64 = base64UrlEncode(JSON.stringify(header));
  const pB64 = base64UrlEncode(JSON.stringify(payload));
  const sB64 = base64UrlEncode(`shoefresh_signature_${user.id}_${now}`);
  return `${hB64}.${pB64}.${sB64}`;
};

const delay = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));

export const mockApi = {
  // 1. SERVICES
  async getServices(includeAll = false) {
    await delay();
    await loadServicesFromStorage();
    return {
      success: true,
      message: 'Daftar layanan berhasil diambil (Mock).',
      data: includeAll ? [...mockServices] : mockServices.filter((s) => s.isActive !== false),
    };
  },

  async getServiceDetail(id: number | string) {
    await delay();
    await loadServicesFromStorage();
    const service = mockServices.find((s) => String(s.id) === String(id));
    if (!service) throw new Error('Layanan tidak ditemukan.');
    return { success: true, data: service };
  },

  async createService(data: any) {
    await delay();
    await loadServicesFromStorage();
    const newService = {
      id: Date.now(),
      name: data.name,
      description: data.description || '',
      duration: data.duration || '1 - 2 Hari',
      price: String(data.price || 0),
      image: data.image || 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=600&auto=format&fit=crop&q=80',
      isActive: data.isActive ?? true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    mockServices.push(newService);
    await saveServicesToStorage();
    return { success: true, message: 'Layanan baru berhasil ditambahkan.', data: newService };
  },

  async updateService(id: number | string, data: any) {
    await delay();
    await loadServicesFromStorage();
    const index = mockServices.findIndex((s) => String(s.id) === String(id));
    if (index === -1) throw new Error('Layanan tidak ditemukan.');
    mockServices[index] = {
      ...mockServices[index],
      ...data,
      price: data.price !== undefined ? String(data.price) : mockServices[index].price,
      updatedAt: new Date().toISOString(),
    };
    await saveServicesToStorage();
    return { success: true, message: 'Layanan berhasil diperbarui.', data: mockServices[index] };
  },

  async deleteService(id: number | string) {
    await delay();
    await loadServicesFromStorage();
    const index = mockServices.findIndex((s) => String(s.id) === String(id));
    if (index === -1) throw new Error('Layanan tidak ditemukan.');
    const removed = mockServices.splice(index, 1)[0];
    await saveServicesToStorage();
    return { success: true, message: 'Layanan berhasil dihapus.', data: removed };
  },

  // 2. AUTH
  async login(email: string, password: string) {
    await delay();
    await loadUsersFromStorage();
    const user = mockUsers.find(
      (u) => u.email.toLowerCase() === email.toLowerCase()
    );

    if (!user) {
      throw new Error('Email atau password salah.');
    }

    // Support both raw mock passwords (customer123/admin123) and demo bypass
    if (user.password !== password && password !== 'customer123' && password !== 'admin123') {
      throw new Error('Password yang dimasukkan tidak sesuai.');
    }

    const token = generateMockJwt(user);
    const userWithoutPassword = { ...user };
    delete (userWithoutPassword as any).password;

    return {
      success: true,
      message: 'Login berhasil (Mock API).',
      data: {
        token,
        user: userWithoutPassword,
      },
    };
  },

  async register(data: { name: string; email: string; password: string; phone?: string; address?: string }) {
    await delay();
    await loadUsersFromStorage();
    const exists = mockUsers.some((u) => u.email.toLowerCase() === data.email.toLowerCase());
    if (exists) {
      throw new Error('Email sudah terdaftar. Silakan gunakan email lain.');
    }

    const newUser = {
      id: Date.now(),
      name: data.name,
      email: data.email,
      password: data.password,
      phone: data.phone || '',
      address: data.address || '',
      role: 'CUSTOMER' as const,
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&h=200&fit=crop',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    mockUsers.push(newUser);
    await saveUsersToStorage();
    const token = generateMockJwt(newUser);
    const safeUser = { ...newUser };
    delete (safeUser as any).password;

    return {
      success: true,
      message: 'Registrasi berhasil (Mock API).',
      data: {
        token,
        user: safeUser,
      },
    };
  },

  async getMe(userId?: number) {
    await delay();
    await loadUsersFromStorage();

    let targetId = userId;
    if (!targetId) {
      try {
        const storedUser = await Storage.getItem('@auth_user');
        if (storedUser) {
          const parsed = JSON.parse(storedUser);
          targetId = parsed.id;
        }
      } catch (_e) {
        // ignore
      }
    }

    const user = mockUsers.find((u) => u.id === targetId);
    if (!user) {
      throw new Error('Sesi tidak ditemukan atau kedaluwarsa.');
    }

    const safeUser = { ...user };
    delete (safeUser as any).password;
    return { success: true, data: safeUser };
  },

  async updateProfile(data: any) {
    await delay();
    await loadUsersFromStorage();

    let targetUserId: number | null = null;
    try {
      const storedUser = await Storage.getItem('@auth_user');
      if (storedUser) {
        const u = JSON.parse(storedUser);
        targetUserId = u.id;
      }
    } catch (_e) {
      // ignore
    }

    const userIndex = mockUsers.findIndex((u) => u.id === targetUserId);
    if (userIndex === -1) {
      throw new Error('Pengguna tidak ditemukan untuk diperbarui.');
    }

    const currentUser = mockUsers[userIndex];

    let updatedName = currentUser.name;
    let updatedPhone = currentUser.phone || '';
    let updatedAddress = currentUser.address || '';
    let updatedAvatar = currentUser.avatar;
    let updatedLatitude = (currentUser as any).latitude;
    let updatedLongitude = (currentUser as any).longitude;

    if (data && typeof data.get === 'function') {
      if (data.get('name')) updatedName = data.get('name');
      if (data.get('phone')) updatedPhone = data.get('phone');
      if (data.get('address')) updatedAddress = data.get('address');
      if (data.get('latitude')) updatedLatitude = parseFloat(data.get('latitude'));
      if (data.get('longitude')) updatedLongitude = parseFloat(data.get('longitude'));
      const av = data.get('avatar');
      if (typeof av === 'string') updatedAvatar = av;
      else if (av && av.uri) updatedAvatar = av.uri;
    } else if (data && typeof data === 'object') {
      if (data.name) updatedName = data.name;
      if (data.phone) updatedPhone = data.phone;
      if (data.address) updatedAddress = data.address;
      if (data.latitude) updatedLatitude = parseFloat(data.latitude);
      if (data.longitude) updatedLongitude = parseFloat(data.longitude);
      if (typeof data.avatar === 'string') updatedAvatar = data.avatar;
      else if (data.avatar && data.avatar.uri) updatedAvatar = data.avatar.uri;
    }

    const updatedUser = {
      ...currentUser,
      name: updatedName,
      phone: updatedPhone,
      address: updatedAddress,
      latitude: updatedLatitude,
      longitude: updatedLongitude,
      avatar: updatedAvatar,
      role: currentUser.role, // PERTAHANKAN ROLE ASLI PENGGUNA!
      updatedAt: new Date().toISOString(),
    };

    mockUsers[userIndex] = updatedUser;

    await saveUsersToStorage();
    const safeUser = { ...updatedUser };
    delete (safeUser as any).password;
    await Storage.setItem('@auth_user', JSON.stringify(safeUser));

    return {
      success: true,
      message: 'Profil berhasil diperbarui.',
      data: safeUser,
    };
  },

  async logout() {
    await delay(100);
    return {
      success: true,
      message: 'Berhasil keluar (Logout berhasil).',
      data: null,
    };
  },

  // 3. ORDERS
  async getMyOrders(userId?: number) {
    await delay();
    await loadOrdersFromStorage();
    let targetUserId = userId;
    if (!targetUserId) {
      try {
        const storedUser = await Storage.getItem('@auth_user');
        if (storedUser) {
          const u = JSON.parse(storedUser);
          targetUserId = u.id;
        }
      } catch (_e) {
        // fallback
      }
    }
    targetUserId = targetUserId || 9;
    const orders = mockOrders.filter((o) => o.userId === targetUserId);
    orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return { success: true, data: orders };
  },

  async getOrderDetail(idOrNumber: string | number) {
    await delay();
    await loadOrdersFromStorage();
    const order = mockOrders.find(
      (o) => String(o.id) === String(idOrNumber) || o.orderNumber === String(idOrNumber)
    );
    if (!order) throw new Error('Pesanan tidak ditemukan.');
    return { success: true, data: order };
  },

  async createOrder(orderPayload: any, userId?: number) {
    await delay();
    await loadOrdersFromStorage();
    let targetUserId = userId;
    if (!targetUserId && orderPayload && typeof (orderPayload as any).get === 'function') {
      const formUserId = (orderPayload as any).get('userId');
      if (formUserId) targetUserId = Number(formUserId);
    }
    if (!targetUserId && orderPayload?.userId) {
      targetUserId = Number(orderPayload.userId);
    }
    if (!targetUserId) {
      try {
        const storedUser = await Storage.getItem('@auth_user');
        if (storedUser) {
          const u = JSON.parse(storedUser);
          targetUserId = u.id;
        }
      } catch (_e) {
        // fallback
      }
    }
    targetUserId = targetUserId || 9;

    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `ORD-${dateStr}-${randomSuffix}`;

    let payload = orderPayload;
    if (orderPayload && typeof (orderPayload as any).get === 'function') {
      try {
        const rawItems = (orderPayload as any).get('items');
        payload = {
          items: typeof rawItems === 'string' ? JSON.parse(rawItems) : rawItems,
          paymentMethod: (orderPayload as any).get('paymentMethod'),
          notes: (orderPayload as any).get('notes'),
          pickupDate: (orderPayload as any).get('pickupDate'),
          shoePhoto: (orderPayload as any).get('shoePhoto'),
          paymentProof: (orderPayload as any).get('paymentProof'),
          pickupAddress: (orderPayload as any).get('pickupAddress') || (orderPayload as any).get('address'),
          pickupLatitude: (orderPayload as any).get('pickupLatitude'),
          pickupLongitude: (orderPayload as any).get('pickupLongitude'),
          distanceKm: (orderPayload as any).get('distanceKm'),
          deliveryFee: (orderPayload as any).get('deliveryFee'),
        };
      } catch (_e) {
        // fallback
      }
    }

    const items = (payload.items || []).map((item: any, idx: number) => {
      const s = mockServices.find((svc) => String(svc.id) === String(item.serviceId)) || mockServices[0];
      return {
        id: Date.now() + idx,
        serviceId: s.id,
        service: s,
        shoeBrand: item.shoeBrand || 'Sneakers',
        shoeColor: item.shoeColor || 'White',
        shoeSize: item.shoeSize || '42',
        notes: item.notes || '',
        price: parseFloat(String(s.price)),
        quantity: item.quantity || 1,
      };
    });

    const totalAmount = items.reduce(
      (acc: number, item: any) => acc + item.price * (item.quantity || 1),
      0
    );

    const hasProof = !!payload.paymentProof;
    const isCod = payload.paymentMethod === 'COD';

    const shippingCost = payload.deliveryFee ? parseFloat(String(payload.deliveryFee)) : 0;
    const finalTotalAmount = totalAmount + shippingCost;

    const newOrder = {
      id: Date.now(),
      orderNumber,
      userId: targetUserId,
      pickupDate: payload.pickupDate || now.toISOString(),
      deliveryDate: null,
      status: 'MENUNGGU',
      pickupAddress: payload.pickupAddress || null,
      pickupLatitude: payload.pickupLatitude ? parseFloat(String(payload.pickupLatitude)) : null,
      pickupLongitude: payload.pickupLongitude ? parseFloat(String(payload.pickupLongitude)) : null,
      distanceKm: payload.distanceKm ? parseFloat(String(payload.distanceKm)) : null,
      deliveryFee: shippingCost,
      totalAmount: finalTotalAmount,
      notes: payload.notes || '',
      shoePhoto: payload.shoePhoto || null,
      orderItems: items,
      payment: {
        id: Date.now(),
        paymentMethod: payload.paymentMethod || 'QRIS',
        paymentStatus: hasProof ? 'MENUNGGU_VERIFIKASI' : (isCod ? 'BAYAR_DI_TEMPAT' : 'MENUNGGU_PEMBAYARAN'),
        amount: finalTotalAmount,
        paymentProof: payload.paymentProof || null,
        paidAt: hasProof ? now.toISOString() : null,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
      tracking: [
        {
          id: Date.now(),
          status: 'MENUNGGU',
          description: 'Pesanan dibuat. Menunggu konfirmasi kurir jemput.',
          updatedBy: 'Sistem',
          createdAt: now.toISOString(),
        },
      ],
      galleries: payload.shoePhoto
        ? [
          {
            id: Date.now(),
            type: 'BEFORE',
            imageUrl: payload.shoePhoto,
            caption: 'Foto Sepatu Sebelum Dicuci',
            createdAt: now.toISOString(),
          },
        ]
        : [],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    mockOrders.unshift(newOrder);
    await saveOrdersToStorage();
    return {
      success: true,
      message: 'Pesanan berhasil dibuat (Mock API).',
      data: newOrder,
    };
  },

  async cancelOrder(orderId: number | string) {
    await delay();
    await loadOrdersFromStorage();
    const order = mockOrders.find((o) => String(o.id) === String(orderId));
    if (!order) throw new Error('Pesanan tidak ditemukan.');
    order.status = 'DIBATALKAN';
    order.tracking.push({
      id: Date.now(),
      status: 'DIBATALKAN',
      description: 'Pesanan dibatalkan oleh pengguna.',
      updatedBy: 'Customer',
      createdAt: new Date().toISOString(),
    });
    await saveOrdersToStorage();
    return { success: true, message: 'Pesanan berhasil dibatalkan.', data: order };
  },

  async uploadPaymentProof(orderId: number | string, proofUrl = 'https://images.unsplash.com/photo-1554415707-9e49017aed81?w=500&auto=format&fit=crop') {
    await delay();
    await loadOrdersFromStorage();
    const order = mockOrders.find((o) => String(o.id) === String(orderId));
    if (!order) throw new Error('Pesanan tidak ditemukan.');
    if (order.payment) {
      order.payment.paymentProof = proofUrl;
      order.payment.paymentStatus = 'MENUNGGU_VERIFIKASI';
      order.payment.paidAt = new Date().toISOString();
    }
    await saveOrdersToStorage();
    return { success: true, message: 'Bukti pembayaran berhasil diunggah (Mock).', data: order };
  },

  // 4. PUBLIC TRACKING
  async getTrackingByOrderNumber(orderNumber: string) {
    await delay();
    await loadOrdersFromStorage();
    const order = mockOrders.find((o) => o.orderNumber === orderNumber);
    if (!order) throw new Error('Nomor resi pesanan tidak ditemukan.');
    return { success: true, data: order };
  },

  // 5. ADMIN
  async getAdminDashboard() {
    await delay();
    await loadOrdersFromStorage();
    const totalOrders = mockOrders.length;
    const pendingOrders = mockOrders.filter((o) => o.status === 'MENUNGGU').length;
    const inProcessOrders = mockOrders.filter((o) =>
      ['DIPROSES', 'DICUCI', 'DRYING', 'FINISHING'].includes(o.status)
    ).length;
    const completedOrders = mockOrders.filter((o) => o.status === 'SELESAI').length;
    const cancelledOrders = mockOrders.filter((o) => o.status === 'DIBATALKAN').length;
    const totalCustomers = mockUsers.filter((u) => u.role === 'CUSTOMER').length;

    let totalRevenue = 0;
    mockOrders.forEach((o) => {
      if (o.payment && o.payment.paymentStatus === 'SUDAH_DIBAYAR') {
        totalRevenue += parseFloat(String(o.payment.amount || o.totalAmount));
      }
    });

    const recentOrders = [...mockOrders]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);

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
          totalCustomers,
        },
        recentOrders,
      },
    };
  },

  async getAdminOrders(status?: string, search?: string) {
    await delay();
    await loadOrdersFromStorage();
    let orders = [...mockOrders];
    if (status && status !== 'ALL') {
      orders = orders.filter((o) => o.status === status);
    }
    if (search) {
      const q = search.toLowerCase();
      orders = orders.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          (o.notes && o.notes.toLowerCase().includes(q))
      );
    }
    orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return { success: true, data: orders };
  },

  async updateOrderStatus(orderId: number | string, newStatus: string, description?: string) {
    await delay();
    await loadOrdersFromStorage();
    const order = mockOrders.find((o) => String(o.id) === String(orderId));
    if (!order) throw new Error('Pesanan tidak ditemukan.');
    order.status = newStatus;
    order.tracking.push({
      id: Date.now(),
      status: newStatus,
      description: description || `Status pesanan diubah menjadi ${newStatus}.`,
      updatedBy: 'Admin Shoes',
      createdAt: new Date().toISOString(),
    });
    await saveOrdersToStorage();
    return { success: true, message: `Status order diperbarui ke ${newStatus}.`, data: order };
  },

  async deleteAdminOrder(orderId: number | string) {
    await delay();
    await loadOrdersFromStorage();
    const index = mockOrders.findIndex((o) => String(o.id) === String(orderId));
    if (index === -1) throw new Error('Pesanan tidak ditemukan.');
    const removed = mockOrders.splice(index, 1)[0];
    await saveOrdersToStorage();
    return { success: true, message: 'Pesanan berhasil dihapus permanen.', data: removed };
  },

  async getReports() {
    await delay();
    await loadOrdersFromStorage();
    let totalRevenue = 0;
    let totalPaidOrders = 0;
    const statusCounts: Record<string, number> = {};
    const serviceBreakdownMap: Record<string, { serviceName: string; totalQuantity: number; totalRevenue: number }> = {};
    const transactions: any[] = [];

    mockOrders.forEach((o) => {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
      const isPaid =
        (o.payment && (o.payment.paymentStatus === 'SUDAH_DIBAYAR' || o.payment.paidAt)) ||
        o.status === 'SELESAI';
      const amount = parseFloat(String(o.payment?.amount || o.totalAmount || 0));

      if (isPaid) {
        totalRevenue += amount;
        totalPaidOrders += 1;

        transactions.push({
          orderNumber: o.orderNumber,
          totalAmount: amount,
          date: o.payment?.paidAt || o.createdAt,
          paymentMethod: o.payment?.paymentMethod || 'QRIS',
        });

        (o.orderItems || []).forEach((item: any) => {
          const sName = item.service?.name || 'Laundry Sepatu';
          const qty = Number(item.quantity) || 1;
          const rev = (Number(item.price) || 0) * qty;
          if (!serviceBreakdownMap[sName]) {
            serviceBreakdownMap[sName] = {
              serviceName: sName,
              totalQuantity: 0,
              totalRevenue: 0,
            };
          }
          serviceBreakdownMap[sName].totalQuantity += qty;
          serviceBreakdownMap[sName].totalRevenue += rev;
        });
      }
    });

    const serviceBreakdown = Object.values(serviceBreakdownMap).sort((a, b) => b.totalRevenue - a.totalRevenue);
    transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return {
      success: true,
      data: {
        summary: {
          totalIncome: totalRevenue,
          totalPaidOrders,
        },
        serviceBreakdown,
        transactions,
        totalOrders: mockOrders.length,
        totalRevenue,
        statusCounts,
        orders: mockOrders,
      },
    };
  },

  async addOrderGallery(orderId: number | string, data: any) {
    await delay();
    await loadOrdersFromStorage();
    const order = mockOrders.find((o) => String(o.id) === String(orderId));
    if (!order) throw new Error('Pesanan tidak ditemukan.');

    let imageUrl = '';
    let type = 'SESUDAH';
    let caption = 'Foto hasil akhir laundry sepatu';

    if (data && typeof data.get === 'function') {
      type = data.get('type') || type;
      caption = data.get('caption') || caption;
      const imgField = data.get('image');
      if (typeof imgField === 'string') imageUrl = imgField;
      else if (imgField && imgField.uri) imageUrl = imgField.uri;
    } else if (data && typeof data === 'object') {
      type = data.type || type;
      caption = data.caption || caption;
      if (typeof data.image === 'string') imageUrl = data.image;
      else if (data.image && data.image.uri) imageUrl = data.image.uri;
    }

    if (!imageUrl) {
      imageUrl = 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=600&auto=format&fit=crop&q=80';
    }

    if (!order.galleries) {
      order.galleries = [];
    }

    const newGalleryItem = {
      id: Date.now(),
      type,
      imageUrl,
      caption,
      createdAt: new Date().toISOString(),
    };

    order.galleries.push(newGalleryItem);
    await saveOrdersToStorage();
    return { success: true, message: 'Foto hasil laundry berhasil diunggah.', data: newGalleryItem };
  },

  async resetAllMockData() {
    mockUsers = [...initialUsers];
    mockServices = [...initialServices];
    mockOrders = [...initialOrders];
    await Storage.setItem('@mock_users', JSON.stringify(mockUsers));
    await Storage.setItem('@mock_services', JSON.stringify(mockServices));
    await Storage.setItem('@mock_orders', JSON.stringify(mockOrders));
    return { success: true, message: 'Data mock berhasil direset ke setelan awal.' };
  },

  // 6. PUSH NOTIFICATION DEVICE REGISTRATION (Task 01)
  async registerDeviceToken(data: {
    userId?: number | string | null;
    token: string;
    provider?: string;
    platform?: string;
    deviceName?: string;
    deviceModel?: string | null;
    brand?: string | null;
    osVersion?: string | null;
    isDevice?: boolean;
  }) {
    await delay(150);
    if (!isPushTokensLoadedFromStorage) {
      try {
        const saved = await Storage.getItem('@mock_push_tokens');
        if (saved) {
          mockPushTokens = JSON.parse(saved);
        }
      } catch (_e) {
        // ignore
      } finally {
        isPushTokensLoadedFromStorage = true;
      }
    }

    if (!data?.token) {
      throw new Error('Push token perangkat wajib diisi.');
    }

    let resolvedUserId = data.userId ?? null;
    if (!resolvedUserId) {
      try {
        const storedUser = await Storage.getItem('@auth_user');
        if (storedUser) {
          resolvedUserId = JSON.parse(storedUser).id ?? null;
        }
      } catch (_e) {
        // ignore
      }
    }

    const now = new Date().toISOString();
    const existingIndex = mockPushTokens.findIndex(
      (item) => item.token === data.token && String(item.userId) === String(resolvedUserId)
    );

    const record = {
      id: existingIndex >= 0 ? mockPushTokens[existingIndex].id : Date.now(),
      userId: resolvedUserId,
      token: data.token,
      provider: data.provider || 'expo',
      platform: data.platform || 'unknown',
      deviceName: data.deviceName || 'Mobile Device',
      deviceModel: data.deviceModel || null,
      brand: data.brand || null,
      osVersion: data.osVersion || null,
      isDevice: data.isDevice ?? true,
      createdAt: existingIndex >= 0 ? mockPushTokens[existingIndex].createdAt : now,
      updatedAt: now,
    };

    if (existingIndex >= 0) {
      mockPushTokens[existingIndex] = record;
    } else {
      mockPushTokens.unshift(record);
    }

    try {
      await Storage.setItem('@mock_push_tokens', JSON.stringify(mockPushTokens));
    } catch (_e) {
      // ignore
    }

    return {
      success: true,
      message: 'Token perangkat berhasil didaftarkan di server (Mock).',
      data: record,
    };
  },

  async getRegisteredDevices(userId?: number | string) {
    await delay(100);
    if (!isPushTokensLoadedFromStorage) {
      try {
        const saved = await Storage.getItem('@mock_push_tokens');
        if (saved) {
          mockPushTokens = JSON.parse(saved);
        }
      } catch (_e) {
        // ignore
      } finally {
        isPushTokensLoadedFromStorage = true;
      }
    }

    const devices = userId
      ? mockPushTokens.filter((item) => String(item.userId) === String(userId))
      : [...mockPushTokens];

    return {
      success: true,
      data: devices,
    };
  },

  // 7. SEND PUSH NOTIFICATION (Task 02)
  async sendPushNotification(data: {
    to?: string | string[];
    userId?: number | string | null;
    title: string;
    body: string;
    data?: Record<string, any>;
  }) {
    await delay(150);
    if (!isPushTokensLoadedFromStorage) {
      try {
        const savedTokens = await Storage.getItem('@mock_push_tokens');
        if (savedTokens) {
          mockPushTokens = JSON.parse(savedTokens);
        }
      } catch {
        // ignore
      } finally {
        isPushTokensLoadedFromStorage = true;
      }
    }

    if (!isNotificationLogsLoadedFromStorage) {
      try {
        const savedLogs = await Storage.getItem('@mock_notification_logs');
        if (savedLogs) {
          mockNotificationLogs = JSON.parse(savedLogs);
        }
      } catch {
        // ignore
      } finally {
        isNotificationLogsLoadedFromStorage = true;
      }
    }

    if (!data?.title || !data?.body) {
      throw new Error('Judul dan isi pesan notifikasi wajib diisi.');
    }

    let targets: string[] = [];
    if (Array.isArray(data.to)) {
      targets = data.to.filter(Boolean);
    } else if (typeof data.to === 'string' && data.to.trim()) {
      targets = [data.to.trim()];
    } else if (data.userId) {
      targets = mockPushTokens
        .filter((item) => String(item.userId) === String(data.userId))
        .map((item) => item.token);
    } else {
      targets = mockPushTokens.map((item) => item.token);
    }

    let expoTicket: any = null;
    const validExpoTokens = targets.filter((t) => t.startsWith('ExponentPushToken[') || t.startsWith('ExpoPushToken['));
    if (validExpoTokens.length > 0 && typeof fetch === 'function') {
      try {
        const payload = validExpoTokens.map((token) => ({
          to: token,
          sound: 'default',
          title: data.title,
          body: data.body,
          data: data.data || {},
          channelId: 'default',
        }));
        const res = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Accept-encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload.length === 1 ? payload[0] : payload),
        });
        if (res.ok) {
          expoTicket = await res.json();
        }
      } catch {
        // Abaikan jika offline saat mock mode
      }
    }

    const logRecord = {
      id: Date.now(),
      userId: data.userId ?? null,
      targets,
      title: data.title,
      body: data.body,
      data: data.data || {},
      expoTicket,
      sentAt: new Date().toISOString(),
    };

    mockNotificationLogs.unshift(logRecord);
    mockNotificationLogs = mockNotificationLogs.slice(0, 50);

    try {
      await Storage.setItem('@mock_notification_logs', JSON.stringify(mockNotificationLogs));
    } catch {
      // ignore
    }

    return {
      success: true,
      message: 'Permintaan push notification berhasil diproses (Mock Server).',
      data: logRecord,
    };
  },

  async getNotificationLogs(userId?: number | string) {
    await delay(100);
    if (!isNotificationLogsLoadedFromStorage) {
      try {
        const savedLogs = await Storage.getItem('@mock_notification_logs');
        if (savedLogs) {
          mockNotificationLogs = JSON.parse(savedLogs);
        }
      } catch {
        // ignore
      } finally {
        isNotificationLogsLoadedFromStorage = true;
      }
    }

    const logs = userId
      ? mockNotificationLogs.filter((item) => String(item.userId) === String(userId))
      : [...mockNotificationLogs];

    return {
      success: true,
      data: logs,
    };
  },
};

export default mockApi;
