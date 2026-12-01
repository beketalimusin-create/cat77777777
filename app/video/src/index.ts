import React from 'react'
import { registerRoot, Composition, Still } from 'remotion'
import { VideoComp, Thumb, calcVideo, VideoProps, ThumbProps } from './Doc'

const demo: VideoProps = { title: 'Preview', total: 4, scenes: [{ at: 0, dur: 4, type: 'card', overlay: 'The Smartest Cat AI' }], voice: [] }

const Doc: React.FC<VideoProps> = (p) => React.createElement(VideoComp, { ...p, vertical: false })
const Short: React.FC<VideoProps> = (p) => React.createElement(VideoComp, { ...p, vertical: true })

const Root: React.FC = () =>
  React.createElement(React.Fragment, null,
    React.createElement(Composition as any, { id: 'doc', component: Doc, fps: 30, width: 1920, height: 1080, durationInFrames: 120, defaultProps: demo, calculateMetadata: calcVideo }),
    React.createElement(Composition as any, { id: 'short', component: Short, fps: 30, width: 1080, height: 1920, durationInFrames: 120, defaultProps: demo, calculateMetadata: calcVideo }),
    React.createElement(Still as any, { id: 'thumb', component: Thumb, width: 1280, height: 720, defaultProps: { text: 'The Smartest Cat AI' } as ThumbProps }),
  )

registerRoot(Root)
