const retryWithBackoff = async (
  fn: () => Promise<any>,
  retries = 3,
  delay = 1000
) => {
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt < retries - 1) {
        await new Promise((resolve) =>
          setTimeout(resolve, delay * (attempt + 1))
        );
      } else {
        throw error;
      }
    }
  }
};

export default retryWithBackoff;
