import { t } from '../../i18n';
import { useState } from 'react';
import { Field } from '../../components/Field';
import { Select } from '../../components/Select';
import { TextArea } from '../../components/TextArea';
import { useForm } from '../../components/useForm';
import { api } from '../../services/api';
import { moneyInput } from '../../shared/money';
import { FileUpload } from './FileUpload';
import { AVAILABILITY, CATEGORIES, productFormSchema, SALE_UNITS, type Product } from './model';

const text = (value: number | null | undefined) =>
  value === null || value === undefined ? '' : String(value).replace('.', ',');

export const ProductForm = ({
  product,
  onSaved,
}: {
  product?: Product;
  onSaved: (product: Product) => void;
}) => {
  const [image, setImage] = useState(product?.image ?? null);
  const [texture, setTexture] = useState(product?.texture ?? null);
  const [uploads, setUploads] = useState(0);
  const trackUpload = (busy: boolean) => setUploads((n) => n + (busy ? 1 : -1));

  const form = useForm(productFormSchema, async (data) => {
    const body = { ...data, imageFileId: image?.id ?? null, textureFileId: texture?.id ?? null };
    const result = await api<{ product: Product }>(
      product ? `/products/${product.id}` : '/products',
      { method: product ? 'PATCH' : 'POST', body },
    );
    onSaved(result.product);
  });
  const e = form.errors;

  return (
    <form className="card" onSubmit={form.onSubmit} noValidate>
      {form.failure && (
        <p className="alert" role="alert">
          {form.failure}
        </p>
      )}
      <h2 className="form-section">{t('Основное')}</h2>
      <Field label={t('Название')} name="name" defaultValue={product?.name} error={e.name} />
      <Field
        label={t('Производитель')}
        name="brand"
        defaultValue={product?.brand ?? ''}
        error={e.brand}
      />
      <Field label="SKU" name="sku" defaultValue={product?.sku ?? ''} error={e.sku} />
      <Select
        label={t('Категория')}
        name="category"
        options={CATEGORIES}
        defaultValue={product?.category ?? 'laminate'}
      />
      <h2 className="form-section">{t('Цена и упаковка')}</h2>
      <Select
        label={t('Единица продажи')}
        name="saleUnit"
        options={SALE_UNITS}
        defaultValue={product?.saleUnit ?? 'pack'}
      />
      <Field
        label={t('Цена за единицу продажи, ₸')}
        name="priceMinor"
        inputMode="decimal"
        defaultValue={product ? moneyInput(product.priceMinor) : ''}
        error={e.priceMinor}
      />
      <Field
        label={t('Площадь упаковки, м²')}
        name="packAreaM2"
        inputMode="decimal"
        defaultValue={text(product?.packAreaM2)}
        error={e.packAreaM2}
      />
      <Field
        label={t('Запас по умолчанию, %')}
        name="defaultWastePercent"
        inputMode="decimal"
        defaultValue={text(product?.defaultWastePercent)}
        error={e.defaultWastePercent}
      />
      <h2 className="form-section">{t('Характеристики')}</h2>
      <Select
        label={t('Наличие')}
        name="availability"
        options={AVAILABILITY}
        defaultValue={product?.availability ?? 'in_stock'}
      />
      <Field
        label={t('Толщина, мм (необязательно)')}
        name="thicknessMm"
        inputMode="decimal"
        defaultValue={text(product?.thicknessMm)}
        error={e.thicknessMm}
      />
      <Field
        label={t('Класс износостойкости (необязательно)')}
        name="wearClass"
        defaultValue={product?.wearClass ?? ''}
        error={e.wearClass}
      />
      <TextArea
        label={t('Описание')}
        name="description"
        defaultValue={product?.description ?? ''}
        error={e.description}
      />
      <h2 className="form-section">{t('Изображения')}</h2>
      <FileUpload
        label={t('Фото товара')}
        purpose="image"
        value={image}
        onChange={setImage}
        onBusy={trackUpload}
      />
      <FileUpload
        label={t('Текстура пола')}
        purpose="texture"
        value={texture}
        onChange={setTexture}
        onBusy={trackUpload}
      />
      <Field
        label={t('Ширина фрагмента текстуры, м (необязательно)')}
        name="textureWidthM"
        inputMode="decimal"
        defaultValue={text(product?.textureWidthM)}
        error={e.textureWidthM}
      />
      <Field
        label={t('Высота фрагмента текстуры, м (необязательно)')}
        name="textureHeightM"
        inputMode="decimal"
        defaultValue={text(product?.textureHeightM)}
        error={e.textureHeightM}
      />
      <button className="primary" type="submit" disabled={form.pending || uploads > 0}>
        {form.pending ? t('Сохраняем…') : t('Сохранить')}
      </button>
    </form>
  );
};
