# Contributing to IINA Clickable Subtitles

Thank you for your interest in contributing! This document provides guidelines for contributing to the project.

## Getting Started

### Prerequisites

- macOS 10.15 or later
- IINA 1.4.1 or later
- Node.js 14+ (for dependencies)
- Basic knowledge of JavaScript and IINA plugin API

### Development Setup

1. **Fork and clone the repository**
   ```bash
   git clone https://github.com/YOUR-USERNAME/iina-clickable-subtitles.git
   cd iina-clickable-subtitles
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Link plugin to IINA for development**
   ```bash
   /Applications/IINA.app/Contents/MacOS/iina-plugin link $(pwd)
   ```

   This creates a development symlink so IINA can load your local code.

4. **Enable IINA logging** (for debugging)
   - Open IINA Preferences → Advanced
   - Enable verbose logging
   - Logs appear in: `~/Library/Logs/com.colliderli.iina/`

### Development Workflow

1. **Make your changes** to `index.js` or other files
2. **Bump the version** in `Info.json` (required for IINA to reload)
   - Even during development, increment version (e.g., 0.0.17 → 0.0.18)
3. **Restart IINA** completely (Cmd+Q, then reopen)
4. **Test your changes** with video + subtitles
5. **Check logs** for errors: IINA menu → Help → Show Log Viewer

## Code Guidelines

### Code Style

- Use ES6+ JavaScript features
- 2-space indentation
- Descriptive variable and function names
- Add comments for complex logic
- Follow existing code patterns

### Plugin Architecture

The plugin uses:
- **`overlay.simpleMode()`** for displaying subtitles
- **Polling** (100ms interval) for subtitle tracking
- **Responsive CSS** with media queries for different window sizes
- **Native text selection** (`user-select: text`) for macOS Look Up

### Key Files

- `index.js` - Main plugin code
- `Info.json` - Plugin metadata, version, permissions
- `package.json` - npm dependencies
- `jsconfig.json` - TypeScript definitions for autocomplete

## Making Changes

### Bug Fixes

1. Create an issue describing the bug
2. Fork and create a branch: `git checkout -b fix/issue-description`
3. Fix the bug with minimal changes
4. Test thoroughly at different window sizes
5. Commit with descriptive message
6. Open a pull request

### New Features

1. Open an issue to discuss the feature first
2. Wait for maintainer feedback before implementing
3. Fork and create a branch: `git checkout -b feature/description`
4. Implement the feature
5. Update README.md if needed
6. Test thoroughly
7. Open a pull request

### Testing

Before submitting a PR, test:

- ✅ Plugin loads without errors
- ✅ Subtitles display correctly
- ✅ Text selection works
- ✅ macOS Look Up works (right-click, Force Touch)
- ✅ Responsive sizing at different window sizes
- ✅ Works with Devanagari/Hindi subtitles
- ✅ No JavaScript errors in IINA logs

## Commit Messages

Use clear, descriptive commit messages:

```
Add support for VTT subtitle format

- Parse WebVTT timing format
- Handle VTT-style cue identifiers
- Test with sample VTT files
```

## Pull Request Process

1. **Update documentation** if needed (README.md, CONTRIBUTING.md)
2. **Test your changes** thoroughly
3. **Describe your changes** clearly in the PR description
4. **Link related issues** using "Fixes #123" or "Closes #123"
5. **Be responsive** to feedback and requested changes

## Reporting Issues

### Bug Reports

Include:
- IINA version
- macOS version
- Plugin version
- Steps to reproduce
- Expected vs actual behavior
- IINA log output (if relevant)

### Feature Requests

Describe:
- The use case
- How it would help language learners
- Any implementation ideas

## Development Tips

### Debugging

1. **Use console.log()** liberally in `index.js`
2. **Check IINA logs**: Help → Show Log Viewer
3. **Search for plugin name** in logs to filter messages
4. **Test with simple subtitles first** before complex cases

### Common Issues

**Plugin not loading:**
- Check Info.json syntax (valid JSON)
- Verify version number was incremented
- Restart IINA completely

**Subtitles not updating:**
- Check if `sub-text` property is available in mpv
- Verify polling interval is running
- Check for JavaScript errors in logs

**Text selection not working:**
- Verify `overlay.setClickable(true)` is called
- Check CSS `user-select: text` is set
- Ensure overlay is visible

### IINA Plugin API Resources

- [IINA Plugin Documentation](https://docs.iina.io/)
- [mpv Properties Reference](https://mpv.io/manual/master/)
- TypeScript definitions: `node_modules/iina-plugin-definition/iina/index.d.ts`

## Code of Conduct

- Be respectful and inclusive
- Focus on constructive feedback
- Welcome newcomers
- Assume good intentions

## Questions?

- Open an issue for general questions
- Use GitHub Discussions for broader topics
- Check existing issues/PRs first

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

---

Thank you for contributing to make language learning easier! 🙏
