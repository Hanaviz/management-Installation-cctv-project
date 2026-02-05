FROM node:20

# Install dependencies for media handling (ffmpeg) if needed
RUN apt-get update && apt-get install -y ffmpeg libvips-dev && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY . .

# Create volume for auth session
RUN mkdir -p /app/auth_info

# Expose bot port if express is used
EXPOSE 3000

# Start the bot
CMD ["npm", "start"]
