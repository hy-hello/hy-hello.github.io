import { Component } from 'react'

// leaves its children out, instead of taking the page down, when they fail (a model that
// does not load, for one)
export class Optional extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
