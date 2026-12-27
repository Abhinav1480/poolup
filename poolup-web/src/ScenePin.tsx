import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Object3D, Vector3 } from 'three'

export function ScenePin({ position, children }: {
  position: [number, number, number]
  children: string
}) {
  const anchor = useRef<Object3D>(null)
  const canvas = useThree(state => state.gl.domElement)
  const point = useMemo(() => new Vector3(), [])
  const label = useMemo(() => document.createElement('span'), [])
  useLayoutEffect(() => {
    label.className = 'pin'
    Object.assign(label.style, {
      position: 'absolute', top: '0', left: '0', pointerEvents: 'none'
    })
    canvas.parentElement?.appendChild(label)
    return () => { label.remove() }
  }, [canvas, label])
  useLayoutEffect(() => { label.textContent = children }, [children, label])
  useFrame(({camera, size}) => {
    if (!anchor.current) return
    anchor.current.getWorldPosition(point).project(camera)
    label.style.visibility = Math.abs(point.z) > 1 ? 'hidden' : 'visible'
    const x = (1 + point.x) * size.width / 2
    const y = (1 - point.y) * size.height / 2
    label.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,-50%)'
  })
  return <object3D ref={anchor} position={position} />
}
