import noImage from '../../../../skills/cross-framework-ui-components/assets/icons/no-image.svg'

export interface ImageProps {
  source?: string
  altText?: string
  width?: number
  height?: number
  fit?: 'contain' | 'cover' | 'stretch' | 'center'
  cornerRadius?: number
}

export function Image({
  source = noImage,
  altText = 'No image available',
  width = 400,
  height = 300,
  fit = 'contain',
  cornerRadius = 0,
}: ImageProps) {
  return (
    <img
      src={source}
      alt={altText}
      width={width}
      height={height}
      style={{
        display: 'block',
        flex: 'none',
        objectFit: fit === 'stretch' ? 'fill' : fit === 'center' ? 'none' : fit,
        borderRadius: cornerRadius,
      }}
    />
  )
}
