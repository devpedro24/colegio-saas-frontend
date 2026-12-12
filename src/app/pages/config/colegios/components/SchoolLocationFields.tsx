import {useId} from 'react'
import {useIntl} from 'react-intl'
import type {Department} from '../../../admisiones/EnrollmentAddress'
import type {SchoolLocation} from '../colegios.types'

interface Props {
  value: SchoolLocation
  departments: Department[]
  onChange: (location: SchoolLocation) => void
  fieldError: (field: string) => string | undefined
}

export function SchoolLocationFields({value, departments, onChange, fieldError}: Props) {
  const intl = useIntl()
  const id = useId()
  const t = (key: string) => intl.formatMessage({id: key})
  const municipalities = departments.find(item => item.codigo === value.departamento)?.municipios ?? []
  return <div className='row'>
    <div className='col-md-6 fv-row mb-5'>
      <label className='fs-6 fw-semibold mb-2' htmlFor={id + '-department'}>{t('intake.validation.department')} ({t('common.optional')})</label>
      <select className='form-select' id={id + '-department'} value={value.departamento ?? ''}
        onChange={e => onChange({...value, departamento: e.target.value, municipio: ''})}>
        <option value=''>{t('intake.validation.selectDepartment')}</option>
        {departments.map(d => <option key={d.codigo} value={d.codigo}>{d.nombre}</option>)}
      </select>
      <div className='text-danger'>{fieldError('departamento')}</div>
    </div>
    <div className='col-md-6 fv-row mb-5'>
      <label className='fs-6 fw-semibold mb-2' htmlFor={id + '-city'}>{t('intake.validation.municipality')} ({t('common.optional')})</label>
      <select className='form-select' id={id + '-city'} value={value.municipio ?? ''} disabled={!value.departamento}
        onChange={e => onChange({...value, municipio: e.target.value})}>
        <option value=''>{t('intake.validation.selectMunicipality')}</option>
        {municipalities.map(m => <option key={m.codigo} value={m.codigo}>{m.nombre}</option>)}
      </select>
      <div className='text-danger'>{fieldError('municipio')}</div>
    </div>
    <div className='fv-row mb-6'>
      <label className='fs-6 fw-semibold mb-2' htmlFor={id + '-reference'}>{t('colegios.field.publicReference')} ({t('common.optional')})</label>
      <input className='form-control form-control-solid' id={id + '-reference'} maxLength={80} value={value.referencia_publica ?? ''}
        onChange={e => onChange({...value, referencia_publica: e.target.value})} />
      <div className='text-danger'>{fieldError('referencia_publica')}</div>
    </div>
  </div>
}
