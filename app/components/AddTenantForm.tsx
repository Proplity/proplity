'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/apiClient';
import {
  ArrowLeft,
  ArrowRight,
  User,
  Mail,
  Phone,
  Home,
  Calendar,
  DollarSign,
  CheckCircle,
  Search,
  MapPin,
  Bed,
  Bath,
  Link2,
  FileText,
  AlertCircle,
} from 'lucide-react';
import { useMyProperties, useUnits } from '@/hooks/useProperties';
import { useCreateRent } from '@/hooks/useRents';
import { rentPeriod } from '@/lib/paymentFrequency';

const STEPS = ['Tenant Info', 'Link Property', 'Rent Details', 'Review'];

const RENT_FREQUENCY_MAP: Record<string, string> = {
  monthly: 'MONTHLY',
  quarterly: 'QUARTERLY',
  biannually: 'BI_ANNUAL',
  yearly: 'ANNUAL',
};

export function AddTenantForm() {
  const router = useRouter();
  const applicationId = useSearchParams().get('applicationId');
  const [fromApplicant, setFromApplicant] = useState<string | null>(null);
  // The properties this person looks after (published or not), never the public listings. One
  // merged into another is no longer its own property.
  const { data: myProperties, loading: propertiesLoading } = useMyProperties();
  const properties = myProperties.filter((p) => !p.mergedIntoId);
  const { submit: createRent, submitting, error } = useCreateRent();

  const [step, setStep] = useState(0);
  const [propertySearch, setPropertySearch] = useState('');
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [tenantInfo, setTenantInfo] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    nin: '',
    occupation: '',
    employer: '',
  });

  const [rentDetails, setRentDetails] = useState({
    startDate: '',
    endDate: '',
    rentAmount: '',
    serviceCharge: '',
    rentFrequency: 'yearly',
    paymentDueDay: '1',
    gracePeriodDays: '7',
    lateFeeType: 'PERCENTAGE' as 'PERCENTAGE' | 'FIXED',
    lateFeePercentage: '0',
    lateFeeFlatAmount: '0',
  });

  const { data: vacantUnits, loading: unitsLoading } = useUnits(selectedPropertyId, 'VACANT');

  // Opened from an approved application (ISS-046): preselect its property and
  // unit, fill the applicant in as the tenant, and jump to the rent terms.
  useEffect(() => {
    if (!applicationId) return;
    let cancelled = false;
    api.applications
      .get(applicationId)
      .then((res) => {
        const app = res.data.data;
        if (cancelled || app.status !== 'APPROVED' || app.rentId || !app.unit) return;
        const [first, ...rest] = (app.applicant?.name ?? '').split(' ');
        setSelectedPropertyId(app.unit.property.id);
        setSelectedUnitId(app.unitId);
        setTenantInfo((t) => ({
          ...t,
          firstName: first ?? '',
          lastName: rest.join(' '),
          email: app.applicant?.email ?? '',
          phone: app.applicant?.phoneNumber ?? '',
        }));
        setFromApplicant(app.applicant?.name ?? 'the applicant');
        setStep(2);
      })
      .catch(() => toast.error('Could not load that application.'));
    return () => {
      cancelled = true;
    };
  }, [applicationId]);

  useEffect(() => {
    if (!applicationId || !selectedUnitId) return;
    const unit = vacantUnits.find((u) => u.id === selectedUnitId);
    if (unit) {
      const timer = setTimeout(() => {
        setRentDetails((s) =>
          s.rentAmount
            ? s
            : {
                ...s,
                rentAmount: String(unit.rentAmount),
                serviceCharge: String(unit.serviceCharge ?? 0),
              },
        );
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [applicationId, selectedUnitId, vacantUnits]);

  // Auto-select the only vacant unit -- most properties in the seeded data
  // have exactly one, and forcing a second click there would be friction
  // for no reason.
  useEffect(() => {
    if (vacantUnits.length === 1) {
      const timer = setTimeout(() => {
        setSelectedUnitId(vacantUnits[0].id);
        setRentDetails((s) => ({
          ...s,
          rentAmount: String(vacantUnits[0].rentAmount),
          serviceCharge: String(vacantUnits[0].serviceCharge ?? 0),
        }));
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [vacantUnits]);

  const selectedProperty = properties.find((p) => p.id === selectedPropertyId);
  const selectedUnit = vacantUnits.find((u) => u.id === selectedUnitId);

  const filteredProperties = properties.filter(
    (p) =>
      p.name.toLowerCase().includes(propertySearch.toLowerCase()) ||
      p.address.toLowerCase().includes(propertySearch.toLowerCase()),
  );

  const selectProperty = (propertyId: string) => {
    setSelectedPropertyId(propertyId);
    setSelectedUnitId(null);
  };

  const canProceed = () => {
    if (step === 0)
      return tenantInfo.firstName && tenantInfo.lastName && tenantInfo.email && tenantInfo.phone;
    if (step === 1) return selectedUnitId !== null;
    if (step === 2) return rentDetails.startDate && rentDetails.endDate && rentDetails.rentAmount;
    return true;
  };

  const handleSubmit = async () => {
    setFormError(null);
    if (!selectedUnitId) {
      setFormError('Please select a unit before creating the tenancy.');
      return;
    }

    try {
      const rent = await createRent({
        unitId: selectedUnitId,
        ...(fromApplicant && applicationId ? { applicationId } : {}),
        tenantEmail: tenantInfo.email,
        tenantName: `${tenantInfo.firstName} ${tenantInfo.lastName}`.trim(),
        tenantPhone: tenantInfo.phone || undefined,
        startDate: rentDetails.startDate,
        endDate: rentDetails.endDate,
        rentAmount: parseFloat(rentDetails.rentAmount) || 0,
        serviceCharge: parseFloat(rentDetails.serviceCharge) || 0,
        // Security Deposit and Agency Fee inputs were removed from this form
        // (the latter was never actually submitted anywhere -- dead form
        // state). `deposit` is a required, non-nullable field on Rent.
        deposit: 0,
        paymentFrequency: RENT_FREQUENCY_MAP[rentDetails.rentFrequency] ?? 'ANNUAL',
        gracePeriodDays: parseInt(rentDetails.gracePeriodDays, 10) || 0,
        lateFeeType: rentDetails.lateFeeType,
        lateFeePercentage: parseFloat(rentDetails.lateFeePercentage) || 0,
        lateFeeFlatAmount: parseFloat(rentDetails.lateFeeFlatAmount) || 0,
      });

      toast.success(
        rent.tenantInvited
          ? `Tenancy created! An invitation has been sent to ${tenantInfo.email} to set up their account.`
          : `Tenancy created and linked to the existing account for ${tenantInfo.email}.`,
      );
      router.push('/dashboard/tenants');
    } catch {
      // error state is already surfaced via the hook's `error`
    }
  };

  return (
    <div className="mx-auto max-w-3xl p-6">
      {/* Header */}
      <div className="mb-8 flex items-center gap-4">
        <Link
          href="/dashboard/tenants"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50"
        >
          <ArrowLeft className="h-5 w-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold">Add New Tenant</h1>
          <p className="text-sm text-gray-500">Fill in tenant details and link to a property</p>
        </div>
      </div>

      {fromApplicant && (
        <p className="mb-6 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          Creating a tenancy for <strong>{fromApplicant}</strong> from their approved application.
          Set the rent terms below.
        </p>
      )}

      {/* Step Indicator */}
      <div className="mb-8 flex items-center gap-0">
        {STEPS.map((label, i) => (
          <div key={label} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold transition-colors ${
                  i < step
                    ? 'bg-green-500 text-white'
                    : i === step
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-400'
                }`}
              >
                {i < step ? <CheckCircle className="h-5 w-5" /> : i + 1}
              </div>
              <span
                className={`mt-1 text-center text-[11px] font-medium sm:text-xs sm:whitespace-nowrap ${i === step ? 'text-blue-600' : 'text-gray-400'}`}
              >
                {label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={`mx-1 mb-4 h-0.5 flex-1 transition-colors sm:mx-2 ${i < step ? 'bg-green-400' : 'bg-gray-200'}`}
              />
            )}
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-6">
        {/* STEP 0 — Tenant Info */}
        {step === 0 && (
          <div className="space-y-5">
            <div className="mb-2 flex items-center gap-2">
              <User className="h-5 w-5 text-blue-600" />
              <h2 className="font-semibold text-gray-800">Tenant Information</h2>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  First Name <span className="text-red-500">*</span>
                </label>
                <input
                  value={tenantInfo.firstName}
                  onChange={(e) => setTenantInfo((s) => ({ ...s, firstName: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  placeholder="e.g. Adewale"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Last Name <span className="text-red-500">*</span>
                </label>
                <input
                  value={tenantInfo.lastName}
                  onChange={(e) => setTenantInfo((s) => ({ ...s, lastName: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  placeholder="e.g. Johnson"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    value={tenantInfo.email}
                    onChange={(e) => setTenantInfo((s) => ({ ...s, email: e.target.value }))}
                    type="email"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 pl-9 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    placeholder="adewale@email.com"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Phone Number <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    value={tenantInfo.phone}
                    onChange={(e) => setTenantInfo((s) => ({ ...s, phone: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 pl-9 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    placeholder="+234 803 000 0000"
                  />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  NIN (National ID)
                </label>
                <input
                  value={tenantInfo.nin}
                  onChange={(e) => setTenantInfo((s) => ({ ...s, nin: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  placeholder="12345678901"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Occupation</label>
                <input
                  value={tenantInfo.occupation}
                  onChange={(e) => setTenantInfo((s) => ({ ...s, occupation: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  placeholder="e.g. Software Engineer"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Employer / Company
              </label>
              <input
                value={tenantInfo.employer}
                onChange={(e) => setTenantInfo((s) => ({ ...s, employer: e.target.value }))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                placeholder="e.g. Dangote Group"
              />
            </div>
          </div>
        )}

        {/* STEP 1 — Link Property */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="mb-2 flex items-center gap-2">
              <Link2 className="h-5 w-5 text-blue-600" />
              <h2 className="font-semibold text-gray-800">Link to a Property</h2>
            </div>
            <p className="text-sm text-gray-500">
              Select the vacant unit you want to assign to{' '}
              <span className="font-medium text-gray-700">
                {tenantInfo.firstName} {tenantInfo.lastName}
              </span>
              .
            </p>

            <div className="relative">
              <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={propertySearch}
                onChange={(e) => setPropertySearch(e.target.value)}
                placeholder="Search properties..."
                className="w-full rounded-lg border border-gray-300 px-3 py-2 pl-9 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
              {filteredProperties.map((prop) => (
                <button
                  key={prop.id}
                  onClick={() => selectProperty(prop.id)}
                  className={`w-full rounded-xl border-2 p-4 text-left transition-all ${
                    selectedPropertyId === prop.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100">
                      <Home className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{prop.name}</p>
                      <div className="mt-0.5 flex items-center gap-1 text-xs text-gray-500">
                        <MapPin className="h-3 w-3" />
                        {prop.address}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
              {filteredProperties.length === 0 && (
                <div className="py-8 text-center text-sm text-gray-400">
                  {propertiesLoading
                    ? 'Loading your properties…'
                    : properties.length === 0
                      ? 'You have no properties yet. Add one under My Properties first.'
                      : 'No properties match your search.'}
                </div>
              )}
            </div>

            {selectedPropertyId && (
              <div className="rounded-xl border border-gray-200 p-4">
                <p className="mb-3 text-sm font-medium text-gray-700">Select a vacant unit</p>
                {unitsLoading ? (
                  <p className="text-sm text-gray-400">Loading units…</p>
                ) : vacantUnits.length === 0 ? (
                  <p className="text-sm text-gray-400">No vacant units on this property.</p>
                ) : (
                  <div className="space-y-2">
                    {vacantUnits.map((unit) => (
                      <button
                        key={unit.id}
                        onClick={() => {
                          setSelectedUnitId(unit.id);
                          setRentDetails((s) => ({
                            ...s,
                            rentAmount: String(unit.rentAmount),
                            serviceCharge: String(unit.serviceCharge ?? 0),
                          }));
                        }}
                        className={`w-full rounded-lg border-2 p-3 text-left transition-all ${
                          selectedUnitId === unit.id
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-blue-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-gray-900">
                              Unit {unit.unitNumber}
                            </p>
                            <div className="mt-1 flex items-center gap-3 text-xs text-gray-500">
                              <span className="flex items-center gap-1">
                                <Bed className="h-3 w-3" />
                                {unit.bedrooms} bed
                              </span>
                              <span className="flex items-center gap-1">
                                <Bath className="h-3 w-3" />
                                {unit.bathrooms} bath
                              </span>
                            </div>
                          </div>
                          <p className="text-sm font-semibold text-blue-600">
                            ₦{unit.rentAmount.toLocaleString()}
                            {rentPeriod(unit.listedPaymentFrequency)}
                          </p>
                        </div>
                        {selectedUnitId === unit.id && (
                          <div className="mt-2 flex items-center gap-1 text-xs font-medium text-blue-600">
                            <CheckCircle className="h-3.5 w-3.5" /> Selected
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* STEP 2 — Rent Details */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="mb-2 flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-600" />
              <h2 className="font-semibold text-gray-800">Rent Details</h2>
            </div>

            {selectedProperty && selectedUnit && (
              <div className="flex items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 p-3">
                <Home className="h-5 w-5 shrink-0 text-blue-500" />
                <div>
                  <p className="text-sm font-medium text-blue-800">
                    {selectedProperty.name} — Unit {selectedUnit.unitNumber}
                  </p>
                  <p className="text-xs text-blue-600">{selectedProperty.address}</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Rent Start Date <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Calendar className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="date"
                    value={rentDetails.startDate}
                    onChange={(e) =>
                      setRentDetails((s) => ({
                        ...s,
                        startDate: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 pl-9 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Rent End Date <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Calendar className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="date"
                    value={rentDetails.endDate}
                    onChange={(e) =>
                      setRentDetails((s) => ({
                        ...s,
                        endDate: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 pl-9 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Rent Amount <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <DollarSign className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    value={rentDetails.rentAmount}
                    onChange={(e) =>
                      setRentDetails((s) => ({
                        ...s,
                        rentAmount: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 pl-9 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    placeholder="e.g. 850000"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Rent Frequency
                </label>
                <select
                  value={rentDetails.rentFrequency}
                  onChange={(e) =>
                    setRentDetails((s) => ({
                      ...s,
                      rentFrequency: e.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                >
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="biannually">Every 6 months</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Service Charge
                </label>
                <div className="relative">
                  <DollarSign className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    value={rentDetails.serviceCharge}
                    onChange={(e) =>
                      setRentDetails((s) => ({
                        ...s,
                        serviceCharge: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 pl-9 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    placeholder="e.g. 50000"
                  />
                </div>
              </div>
              <div className="flex flex-col justify-end">
                <p className="text-sm text-gray-500">Total per cycle</p>
                <p className="text-lg font-semibold">
                  ₦
                  {(
                    (parseFloat(rentDetails.rentAmount) || 0) +
                    (parseFloat(rentDetails.serviceCharge) || 0)
                  ).toLocaleString()}
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Payment Due Day of Month
              </label>
              <select
                value={rentDetails.paymentDueDay}
                onChange={(e) =>
                  setRentDetails((s) => ({
                    ...s,
                    paymentDueDay: e.target.value,
                  }))
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={String(d)}>
                    {d}
                    {d === 1 ? 'st' : d === 2 ? 'nd' : d === 3 ? 'rd' : 'th'} of every month
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Grace Period (days)
                </label>
                <input
                  type="number"
                  min={0}
                  value={rentDetails.gracePeriodDays}
                  onChange={(e) =>
                    setRentDetails((s) => ({ ...s, gracePeriodDays: e.target.value }))
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  placeholder="7"
                />
                <p className="mt-1 text-xs text-gray-400">
                  Days after the due date before rent is considered overdue.
                </p>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Late Fee</label>
                <select
                  value={rentDetails.lateFeeType}
                  onChange={(e) =>
                    setRentDetails((s) => ({
                      ...s,
                      lateFeeType: e.target.value as 'PERCENTAGE' | 'FIXED',
                    }))
                  }
                  className="mb-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                >
                  <option value="PERCENTAGE">Percentage of rent</option>
                  <option value="FIXED">Flat amount (₦)</option>
                </select>
                {rentDetails.lateFeeType === 'PERCENTAGE' ? (
                  <>
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      value={rentDetails.lateFeePercentage}
                      onChange={(e) =>
                        setRentDetails((s) => ({ ...s, lateFeePercentage: e.target.value }))
                      }
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      placeholder="0"
                    />
                    {parseFloat(rentDetails.lateFeePercentage) > 0 &&
                      parseFloat(rentDetails.rentAmount) > 0 && (
                        <p className="mt-1 text-xs text-gray-400">
                          ≈ ₦
                          {(
                            (parseFloat(rentDetails.rentAmount) *
                              parseFloat(rentDetails.lateFeePercentage)) /
                            100
                          ).toLocaleString()}{' '}
                          per overdue invoice
                        </p>
                      )}
                  </>
                ) : (
                  <input
                    type="number"
                    min={0}
                    value={rentDetails.lateFeeFlatAmount}
                    onChange={(e) =>
                      setRentDetails((s) => ({ ...s, lateFeeFlatAmount: e.target.value }))
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    placeholder="e.g. 10000"
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 — Review */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="mb-2 flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-blue-600" />
              <h2 className="font-semibold text-gray-800">Review & Confirm</h2>
            </div>
            <p className="text-sm text-gray-500">
              Please review the details below before creating the tenancy.
            </p>

            <div className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200">
              <div className="bg-gray-50 px-4 py-2 text-xs font-semibold tracking-wide text-gray-500 uppercase">
                Tenant
              </div>
              <div className="grid grid-cols-2 gap-y-2 px-4 py-3 text-sm">
                <span className="text-gray-500">Full Name</span>
                <span className="font-medium">
                  {tenantInfo.firstName} {tenantInfo.lastName}
                </span>
                <span className="text-gray-500">Email</span>
                <span className="font-medium">{tenantInfo.email}</span>
                <span className="text-gray-500">Phone</span>
                <span className="font-medium">{tenantInfo.phone}</span>
                {tenantInfo.occupation && (
                  <>
                    <span className="text-gray-500">Occupation</span>
                    <span className="font-medium">{tenantInfo.occupation}</span>
                  </>
                )}
              </div>

              <div className="bg-gray-50 px-4 py-2 text-xs font-semibold tracking-wide text-gray-500 uppercase">
                Property
              </div>
              <div className="grid grid-cols-2 gap-y-2 px-4 py-3 text-sm">
                <span className="text-gray-500">Property</span>
                <span className="font-medium">{selectedProperty?.name}</span>
                <span className="text-gray-500">Unit</span>
                <span className="font-medium">{selectedUnit?.unitNumber}</span>
                <span className="text-gray-500">Location</span>
                <span className="font-medium">{selectedProperty?.address}</span>
              </div>

              <div className="bg-gray-50 px-4 py-2 text-xs font-semibold tracking-wide text-gray-500 uppercase">
                Rent
              </div>
              <div className="grid grid-cols-2 gap-y-2 px-4 py-3 text-sm">
                <span className="text-gray-500">Start Date</span>
                <span className="font-medium">{rentDetails.startDate}</span>
                <span className="text-gray-500">End Date</span>
                <span className="font-medium">{rentDetails.endDate}</span>
                <span className="text-gray-500">Rent</span>
                <span className="font-medium">
                  ₦{rentDetails.rentAmount} / {rentDetails.rentFrequency}
                </span>
                {(parseFloat(rentDetails.serviceCharge) || 0) > 0 && (
                  <>
                    <span className="text-gray-500">Service Charge</span>
                    <span className="font-medium">₦{rentDetails.serviceCharge}</span>
                  </>
                )}
                <span className="text-gray-500">Due Day</span>
                <span className="font-medium">
                  {rentDetails.paymentDueDay}
                  {Number(rentDetails.paymentDueDay) === 1
                    ? 'st'
                    : Number(rentDetails.paymentDueDay) === 2
                      ? 'nd'
                      : Number(rentDetails.paymentDueDay) === 3
                        ? 'rd'
                        : 'th'}{' '}
                  of month
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-700">
              An invitation email will be sent to{' '}
              <span className="font-semibold">{tenantInfo.email}</span> to set up their tenant
              portal account.
            </div>
          </div>
        )}
      </div>

      {(formError || error) && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {formError || error}
        </div>
      )}

      {/* Navigation */}
      <div className="mt-6 flex items-center justify-between">
        <button
          onClick={() => (step === 0 ? router.push('/dashboard/tenants') : setStep((s) => s - 1))}
          className="flex items-center gap-2 rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium transition-colors hover:bg-gray-50"
        >
          <ArrowLeft className="h-4 w-4" />
          {step === 0 ? 'Cancel' : 'Back'}
        </button>

        {step < STEPS.length - 1 ? (
          <button
            onClick={() => setStep((s) => s + 1)}
            disabled={!canProceed()}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Continue
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="flex items-center gap-2 rounded-lg bg-green-600 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle className="h-4 w-4" />
            {submitting ? 'Creating…' : 'Create Tenancy'}
          </button>
        )}
      </div>
    </div>
  );
}
