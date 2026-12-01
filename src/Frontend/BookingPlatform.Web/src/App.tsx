import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, RequireAuth } from './auth';
import { AppShell } from './app/AppShell';
import { AdminPage } from './pages/admin/AdminPage';
import { MyBookingsPage } from './pages/bookings/MyBookingsPage';
import { CatalogPage } from './pages/catalog/CatalogPage';
import { ManagePage } from './pages/manage/ManagePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ResourcePage } from './pages/resource/ResourcePage';

/**
 * Корень приложения: маршруты и сессия.
 *
 * Каталог и карточка ресурса открыты анонимно (шлюз пропускает GET каталога),
 * всё остальное закрыто RequireAuth; админка дополнительно требует роль
 * booking-admin.
 */
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<CatalogPage />} />
            <Route path="resources/:id" element={<ResourcePage />} />
            <Route
              path="bookings"
              element={
                <RequireAuth reason="В разделе «Мои брони» видны только ваши бронирования.">
                  <MyBookingsPage />
                </RequireAuth>
              }
            />
            <Route
              path="manage"
              element={
                <RequireAuth reason="Создание ресурсов, услуг и расписаний требует входа.">
                  <ManagePage />
                </RequireAuth>
              }
            />
            <Route
              path="admin"
              element={
                <RequireAuth
                  adminOnly
                  reason="Подтверждение и отклонение броней доступно только администратору."
                >
                  <AdminPage />
                </RequireAuth>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
