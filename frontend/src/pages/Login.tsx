import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuthStore } from '../store/authStore';
import { authApi } from '../services/api';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Building2, Mail, Lock, Eye, EyeOff, Loader2 } from 'lucide-react';
import { clsx } from 'clsx';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = z.object({
  hotelName: z.string().min(1, 'Hotel name is required'),
  hotelAddress: z.string().min(1, 'Address is required'),
  hotelCity: z.string().min(1, 'City is required'),
  hotelCountry: z.string().min(1, 'Country is required'),
  hotelPhone: z.string().min(1, 'Phone is required'),
  hotelEmail: z.string().email('Invalid hotel email'),
  name: z.string().min(1, 'Your name is required'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['ADMIN', 'MANAGER', 'FRONT_DESK', 'HOUSEKEEPING', 'MAINTENANCE']),
});

type LoginForm = z.infer<typeof loginSchema>;
type RegisterForm = z.infer<typeof registerSchema>;

export function Login() {
  const { login } = useAuthStore();
  const [isRegister, setIsRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loginForm = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      hotelName: '',
      hotelAddress: '',
      hotelCity: '',
      hotelCountry: '',
      hotelPhone: '',
      hotelEmail: '',
      name: '',
      email: '',
      password: '',
      role: 'ADMIN',
    },
  });

  const onLoginSubmit = async (data: LoginForm) => {
    setLoading(true);
    setError('');
    try {
      const result = await authApi.login(data.email, data.password);
      login(result.user, result.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const onRegisterSubmit = async (data: RegisterForm) => {
    setLoading(true);
    setError('');
    try {
      const result = await authApi.register(data);
      login(result.user, result.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md" variant="elevated">
        <CardHeader className="text-center pb-6">
          <div className="mx-auto mb-4 w-16 h-16 rounded-2xl bg-blue-100 flex items-center justify-center">
            <Building2 className="w-8 h-8 text-blue-600" />
          </div>
          <CardTitle className="text-2xl">{isRegister ? 'Create Account' : 'Welcome Back'}</CardTitle>
          <p className="text-gray-500 mt-1">
            {isRegister
              ? 'Set up your hotel and start managing guest conversations'
              : 'Sign in to your hotel receptionist dashboard'}
          </p>
        </CardHeader>

        <CardContent>
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm" role="alert">
              {error}
            </div>
          )}

          {isRegister ? (
            <form onSubmit={registerForm.handleSubmit(onRegisterSubmit)} className="space-y-4">
              <h3 className="text-lg font-medium text-gray-900">Hotel Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Hotel Name"
                  {...registerForm.register('hotelName')}
                  error={registerForm.formState.errors.hotelName?.message}
                  placeholder="Grand Hotel"
                />
                <Input
                  label="Phone"
                  {...registerForm.register('hotelPhone')}
                  error={registerForm.formState.errors.hotelPhone?.message}
                  placeholder="+1 (555) 123-4567"
                />
              </div>
              <Input
                label="Address"
                {...registerForm.register('hotelAddress')}
                error={registerForm.formState.errors.hotelAddress?.message}
                placeholder="123 Main Street"
              />
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="City"
                  {...registerForm.register('hotelCity')}
                  error={registerForm.formState.errors.hotelCity?.message}
                  placeholder="New York"
                />
                <Input
                  label="Country"
                  {...registerForm.register('hotelCountry')}
                  error={registerForm.formState.errors.hotelCountry?.message}
                  placeholder="USA"
                />
              </div>
              <Input
                label="Hotel Email"
                type="email"
                {...registerForm.register('hotelEmail')}
                error={registerForm.formState.errors.hotelEmail?.message}
                placeholder="contact@grandhotel.com"
              />

              <div className="border-t border-gray-200 pt-4 mt-2">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Your Account</h3>
                <Input
                  label="Your Name"
                  {...registerForm.register('name')}
                  error={registerForm.formState.errors.name?.message}
                  placeholder="John Smith"
                />
                <Input
                  label="Email"
                  type="email"
                  {...registerForm.register('email')}
                  error={registerForm.formState.errors.email?.message}
                  placeholder="john@grandhotel.com"
                />
                <div className="relative">
                  <Input
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    {...registerForm.register('password')}
                    error={registerForm.formState.errors.password?.message}
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-[38px] text-gray-500 hover:text-gray-700"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                <Select
                  label="Role"
                  options={[
                    { value: 'ADMIN', label: 'Administrator' },
                    { value: 'MANAGER', label: ' Manager' },
                    { value: 'FRONT_DESK', label: 'Front Desk' },
                    { value: 'HOUSEKEEPING', label: 'Housekeeping' },
                    { value: 'MAINTENANCE', label: 'Maintenance' },
                  ]}
                  {...registerForm.register('role')}
                  error={registerForm.formState.errors.role?.message}
                />
              </div>

              <Button type="submit" className="w-full" loading={loading} size="lg">
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Create Account'}
              </Button>
            </form>
          ) : (
            <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4">
              <Input
                label="Email"
                type="email"
                {...loginForm.register('email')}
                error={loginForm.formState.errors.email?.message}
                placeholder="you@hotel.com"
                icon={<Mail className="w-5 h-5" />}
              />
              <div className="relative">
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  {...loginForm.register('password')}
                  error={loginForm.formState.errors.password?.message}
                  placeholder="••••••••"
                  icon={<Lock className="w-5 h-5" />}
                />
                <button
                  type="button"
                  className="absolute right-3 top-[38px] text-gray-500 hover:text-gray-700"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>

              <Button type="submit" className="w-full" loading={loading} size="lg">
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Sign In'}
              </Button>
            </form>
          )}

          <p className="text-center text-sm text-gray-500 mt-6">
            {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister);
                setError('');
                loginForm.reset();
                registerForm.reset();
              }}
              className="text-blue-600 hover:text-blue-700 font-medium"
            >
              {isRegister ? 'Sign in' : 'Create account'}
            </button>
          </p>

          <div className="mt-6 p-4 bg-gray-50 rounded-lg text-xs text-gray-600">
            <p className="font-medium mb-2">Demo Mode</p>
            <p>This is a demonstration system. No real reservations are made. All data is stored locally.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}