import type { ReactNode } from 'react';

type SectionHeadProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  id?: string;
};

/** Заголовок секции. Пропа eyebrow нет намеренно — по ТЗ надзаголовки запрещены. */
export function SectionHead({ title, description, action, id }: SectionHeadProps) {
  return (
    <div className="section-head">
      <div className="section-head__text">
        <h2 className="section-head__title" id={id}>{title}</h2>
        {description && <p className="section-head__desc">{description}</p>}
      </div>
      {action && <div className="section-head__action">{action}</div>}
    </div>
  );
}
